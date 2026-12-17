import httpx
import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from fastapi import HTTPException
from app.integration.gmail.client.dto.unread_msg_dto import fetch_unread_dtos
from app.api.routes.auth import TOKEN_URL
from app.core.config import get_settings
from app.core.security import GmailCredential, decrypt
from app.integration.gmail.messages import preprocess_message
GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me"

logger = logging.getLogger(__name__)

# Shared client: reuses connections instead of a new TLS handshake per call
_http = httpx.Client(
    timeout=httpx.Timeout(15.0, connect=5.0),
    limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),
)
# Per-user token cache: string user ID -> (encrypted refresh token, access token,
# expiration as Unix seconds). The refresh token identifies the connected account.
_token_cache: dict[str, tuple[str, str, float]] = {}
# Serializes token refreshes and protects invalidation by unread requests.
_token_lock = threading.Lock()

_message_workers = ThreadPoolExecutor(max_workers=10, thread_name_prefix="gmail-message")
# Maximum age in seconds from the start of the Gmail fetch, and maximum pages per process.
_unread_cache_ttl = 30
# latest unread messages to fetch in days
UNREAD_MAX_AGE_DAYS = 30
_unread_cache_max_entries = 32
# Key: (user ID, encrypted refresh token, page token, sort, start date, end date, inbox only).
_UnreadCacheKey = tuple[int, str, str | None, str, str | None, str | None, bool]
# Value: (monotonic expiration time, unread page response, timer that removes the entry).
_unread_cache: dict[_UnreadCacheKey, tuple[float, dict, threading.Timer]] = {}
# Protects entries and the generation counter from concurrent access.
_unread_cache_lock = threading.Lock()
# Changes on invalidation so an older in-flight fetch cannot repopulate the cache.
_unread_cache_generation = 0
PAGE_SIZE = 25


def _expire_unread_cache(key: _UnreadCacheKey, expires_at: float) -> None:
    with _unread_cache_lock:
        entry = _unread_cache.get(key)
        if entry and entry[0] == expires_at:
            del _unread_cache[key]


def _invalidate_unread_cache(user_id: int) -> None:
    global _unread_cache_generation
    with _unread_cache_lock:
        _unread_cache_generation += 1
        for key in list(_unread_cache):
            if key[0] == user_id:
                _unread_cache.pop(key)[2].cancel()


def _get_access_token(credential: GmailCredential) -> str:
    """Get an access token, reusing a cached one until shortly before it expires."""
    key = str(credential.user_id)

    cached = _token_cache.get(key)
    if cached and cached[0] == credential.encrypted_refresh_token and cached[2] > time.time() + 60:
        return cached[1]

    # Lock so concurrent requests for the same user don't all refresh at once
    with _token_lock:
        cached = _token_cache.get(key)  # re-check after acquiring the lock
        if cached and cached[0] == credential.encrypted_refresh_token and cached[2] > time.time() + 60:
            return cached[1]

        settings = get_settings()
        try:
            response = _http.post(TOKEN_URL, data={
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "refresh_token": decrypt(credential.encrypted_refresh_token),
                "grant_type": "refresh_token",
            })
        except httpx.TimeoutException:
            logger.warning("Timeout refreshing token for user %s", credential.user_id)
            raise HTTPException(status_code=504, detail="Google took too long to respond")
        except httpx.RequestError as exc:
            logger.error("Network error refreshing token: %s", exc)
            raise HTTPException(status_code=502, detail="Unable to reach Google")

        if response.status_code in (400, 401):
            try:
                error = response.json().get("error")
            except ValueError:
                error = None
            if error == "invalid_grant":
                _token_cache.pop(key, None)
                raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")

        if response.is_error:
            logger.error("Token refresh failed: %s", response.status_code)  # don't log the body, it may be sensitive
            raise HTTPException(status_code=502, detail="Unable to get access token")

        data = response.json()
        token = data["access_token"]
        _token_cache[key] = (
            credential.encrypted_refresh_token,
            token,
            time.time() + int(data.get("expires_in", 3600)),
        )
        return token


def get_unread(
    credential: GmailCredential,
    page_token: str | None = None,
    sort: str = "latest",
    start_date: str | None = None,
    end_date: str | None = None,
    inbox_only: bool = False,
    page_size: int = PAGE_SIZE,
) -> dict:
    safe_page_size = max(1, min(page_size, 50))
    token = _get_access_token(credential)
    headers = {"Authorization": f"Bearer {token}"}
    key = (
        credential.user_id,
        credential.encrypted_refresh_token,
        page_token,
        sort,
        start_date,
        end_date,
        inbox_only,
        safe_page_size,
    )
    with _unread_cache_lock:
        entry = _unread_cache.get(key)
        if entry and entry[0] > time.monotonic():
            return deepcopy(entry[1])
        if entry:
            _unread_cache.pop(key)[2].cancel()
        generation = _unread_cache_generation
        expires_at = time.monotonic() + _unread_cache_ttl

    query_parts = ["is:unread", f"newer_than:{UNREAD_MAX_AGE_DAYS}d"]
    if inbox_only:
        query_parts.append("in:inbox")
    if start_date:
        query_parts.append(f"after:{start_date}")
    if end_date:
        query_parts.append(f"before:{end_date}")

    params = {
        "q": " ".join(query_parts),
        "maxResults": safe_page_size,
        "orderBy": "timestamp",
    }
    if page_token:
        params["pageToken"] = page_token

    try:
        response = _http.get(f"{GMAIL_API}/messages", params=params, headers=headers)
        response.raise_for_status()
        result = response.json()

        print("response:", result["messages"][0] if "messages" in result and result["messages"] else None)

        def fetch_message(entry: dict) -> dict:
            detail = _http.get(
                f"{GMAIL_API}/messages/{entry['id']}",
                params={
                    "format": "metadata",
                    "metadataHeaders": ["Subject", "From", "To", "Date"],
                    "fields": "id,threadId,labelIds,snippet,internalDate,payload/headers",
                },
                headers=headers,
            )
            detail.raise_for_status()
            return preprocess_message(detail.json(), None)

        raw_messages = result.get("messages", [])
        messages = list(_message_workers.map(fetch_message, raw_messages))
        messages.sort(key=lambda m: m.get("date", ""), reverse=sort == "latest")
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 401:
            with _token_lock:
                cached = _token_cache.get(str(credential.user_id))
                if cached and cached[1] == token:
                    _token_cache.pop(str(credential.user_id), None)
            raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail") from exc
        logger.error("Gmail unread request failed with HTTP %s", exc.response.status_code)
        raise HTTPException(status_code=502, detail="Unable to retrieve Gmail messages") from exc
    except (httpx.RequestError, ValueError, KeyError) as exc:
        logger.error("Unable to retrieve Gmail messages (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Unable to retrieve Gmail messages") from exc

    page = {
        "messages": messages,
        "next_page_token": result.get("nextPageToken"),
        "page_size": safe_page_size,
        "total_count": len(messages),
    }
    with _unread_cache_lock:
        if generation == _unread_cache_generation and expires_at > time.monotonic():
            previous = _unread_cache.pop(key, None)
            if previous:
                previous[2].cancel()
            elif len(_unread_cache) >= _unread_cache_max_entries:
                oldest = next(iter(_unread_cache))
                _unread_cache.pop(oldest)[2].cancel()
            timer = threading.Timer(max(0, expires_at - time.monotonic()), _expire_unread_cache, (key, expires_at))
            timer.daemon = True
            _unread_cache[key] = (expires_at, deepcopy(page), timer)
            timer.start()
    return page

def get_message_detail(credential: GmailCredential, message_id: str) -> dict:
    token = _get_access_token(credential)
    headers = {"Authorization": f"Bearer {token}"}
    try:
        detail = _http.get(
            f"{GMAIL_API}/messages/{message_id}",
            params={"format": "full"},
            headers=headers,
        )
        detail.raise_for_status()
        payload = detail.json()

        def get_attachment(attachment_id: str) -> str:
            attachment = _http.get(
                f"{GMAIL_API}/messages/{message_id}/attachments/{attachment_id}",
                headers=headers,
            )
            attachment.raise_for_status()
            return attachment.json()["data"]

        return preprocess_message(payload, get_attachment)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 401:
            with _token_lock:
                cached = _token_cache.get(str(credential.user_id))
                if cached and cached[1] == token:
                    _token_cache.pop(str(credential.user_id), None)
            raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail") from exc
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Message not found") from exc
        logger.error("Gmail message detail failed with HTTP %s", exc.response.status_code)
        raise HTTPException(status_code=502, detail="Unable to retrieve Gmail message") from exc
    except (httpx.RequestError, ValueError, KeyError) as exc:
        logger.error("Unable to retrieve Gmail message (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Unable to retrieve Gmail message") from exc


def get_unread_dto(
    credential: GmailCredential,
    sort: str = "latest",
    start_date: str | None = None,
    end_date: str | None = None,
    inbox_only: bool = False,
    include_snippet: bool = True,
    max_results: int | None = None,
) -> list[dict]:
    token = _get_access_token(credential)
    try:
        return fetch_unread_dtos(
            http=_http,
            workers=_message_workers,
            gmail_api=GMAIL_API,
            token=token,
            sort=sort,
            start_date=start_date,
            end_date=end_date,
            inbox_only=inbox_only,
            include_snippet=include_snippet,
            max_results=max_results,
        )
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 401:
            with _token_lock:
                cached = _token_cache.get(str(credential.user_id))
                if cached and cached[1] == token:
                    _token_cache.pop(str(credential.user_id), None)
            raise HTTPException(
                status_code=401,
                detail="Gmail authorization expired; reconnect Gmail",
            ) from exc
        if exc.response.status_code == 429 or (
            exc.response.status_code == 403 and "rateLimitExceeded" in exc.response.text
        ):
            raise HTTPException(status_code=429, detail="Gmail rate limit hit, try again in a minute") from exc
        logger.error("Gmail metadata request failed with HTTP %s", exc.response.status_code)
        raise HTTPException(status_code=502, detail="Unable to retrieve Gmail messages") from exc
    except (httpx.RequestError, ValueError, KeyError) as exc:
        logger.error("Unable to retrieve Gmail messages (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Unable to retrieve Gmail messages") from exc


def mark_as_read(credential: GmailCredential, message_id: str) -> dict:
    token = _get_access_token(credential)

    try:
        response = _http.post(
            f"{GMAIL_API}/messages/{message_id}/modify",
            json={"removeLabelIds": ["UNREAD"]},
            headers={"Authorization": f"Bearer {token}"},
        )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Gmail took too long to respond")
    except httpx.RequestError as exc:
        logger.error("Gmail network error: %s", exc)
        raise HTTPException(status_code=502, detail="Unable to reach Gmail")
    finally:
        _invalidate_unread_cache(credential.user_id)

    if response.status_code == 401:
        # Cached token may have been revoked early; drop it so the next call refreshes
        _token_cache.pop(str(credential.user_id), None)
        raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
    if response.status_code == 429:
        raise HTTPException(status_code=429, detail="Gmail rate limit hit, try again shortly")
    if response.is_error:
        logger.error("Gmail modify failed with HTTP %s", response.status_code)
        raise HTTPException(
            status_code=502,
            detail=f"Unable to mark message as read (Gmail returned HTTP {response.status_code})",
        )

    return {"success": True, "message_id": message_id}


def mark_as_unread(credential: GmailCredential, message_id: str) -> dict:
    """Mark a single message as unread."""
    try:
        token = _get_access_token(credential)
        headers = {"Authorization": f"Bearer {token}"}
        
        with httpx.Client(timeout=60) as client:
            response = client.post(
                f"{GMAIL_API}/messages/{message_id}/modify",
                json={"addLabelIds": ["UNREAD"]},
                headers=headers,
            )
            if response.status_code == 401:
                raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
            response.raise_for_status()
            return {"success": True, "message_id": message_id}
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        print(f"ERROR in mark_as_unread: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to mark message as unread: {str(exc)}") from exc
    finally:
        _invalidate_unread_cache(credential.user_id)


def delete_email(credential: GmailCredential, message_id: str) -> dict:
    """Move a message to Gmail Trash."""
    token = _get_access_token(credential)
    try:
        response = _http.post(
            f"{GMAIL_API}/messages/{message_id}/trash",
            headers={"Authorization": f"Bearer {token}"},
        )
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="Gmail took too long to respond") from exc
    except httpx.RequestError as exc:
        logger.error("Gmail trash request failed (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Unable to reach Gmail") from exc
    finally:
        _invalidate_unread_cache(credential.user_id)

    if response.status_code == 401:
        with _token_lock:
            cached = _token_cache.get(str(credential.user_id))
            if cached and cached[1] == token:
                _token_cache.pop(str(credential.user_id), None)
        raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
    if response.status_code == 403:
        raise HTTPException(status_code=403, detail="Gmail denied access; check permissions or reconnect Gmail")
    if response.status_code == 429:
        raise HTTPException(status_code=429, detail="Gmail rate limit hit, try again shortly")
    if not response.is_success:
        logger.error("Gmail trash request failed with HTTP %s", response.status_code)
        raise HTTPException(status_code=502, detail="Unable to move message to Trash")
    return {"success": True, "message_id": message_id}


def archive_email(credential: GmailCredential, message_id: str) -> dict:
    """Archive a message (remove from INBOX)."""
    try:
        token = _get_access_token(credential)
        headers = {"Authorization": f"Bearer {token}"}
        
        with httpx.Client(timeout=60) as client:
            response = client.post(
                f"{GMAIL_API}/messages/{message_id}/modify",
                json={"removeLabelIds": ["INBOX"]},
                headers=headers,
            )
            if response.status_code == 401:
                raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
            response.raise_for_status()
            return {"success": True, "message_id": message_id}
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        print(f"ERROR in archive_email: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to archive message: {str(exc)}") from exc
    finally:
        _invalidate_unread_cache(credential.user_id)


def star_email(credential: GmailCredential, message_id: str, starred: bool = True) -> dict:
    """Star or unstar a message."""
    try:
        token = _get_access_token(credential)
        headers = {"Authorization": f"Bearer {token}"}
        
        with httpx.Client(timeout=60) as client:
            if starred:
                response = client.post(
                    f"{GMAIL_API}/messages/{message_id}/modify",
                    json={"addLabelIds": ["STARRED"]},
                    headers=headers,
                )
            else:
                response = client.post(
                    f"{GMAIL_API}/messages/{message_id}/modify",
                    json={"removeLabelIds": ["STARRED"]},
                    headers=headers,
                )
            if response.status_code == 401:
                raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
            response.raise_for_status()
            return {"success": True, "message_id": message_id, "starred": starred}
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        print(f"ERROR in star_email: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to star message: {str(exc)}") from exc
    finally:
        _invalidate_unread_cache(credential.user_id)


def search_emails(
    credential: GmailCredential,
    query: str,
    sort: str = "latest",
) -> dict:
    """Search emails by query (supports subject, sender, etc.)."""
    try:
        token = _get_access_token(credential)
        headers = {"Authorization": f"Bearer {token}"}
        
        params = {
            "q": query,
            "maxResults": 25,
            "orderBy": "timestamp",
        }
        
        with httpx.Client(timeout=60) as client:
            listing = client.get(f"{GMAIL_API}/messages", params=params, headers=headers)
            if listing.status_code == 401:
                raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
            listing.raise_for_status()
            result = listing.json()
            messages = []
            
            for entry in result.get("messages", []):
                detail = client.get(f"{GMAIL_API}/messages/{entry['id']}", params={"format": "full"}, headers=headers)
                detail.raise_for_status()
                
                def get_attachment(attachment_id: str) -> str:
                    attachment = client.get(
                        f"{GMAIL_API}/messages/{entry['id']}/attachments/{attachment_id}",
                        headers=headers,
                    )
                    attachment.raise_for_status()
                    return attachment.json()["data"]

                messages.append(preprocess_message(detail.json(), get_attachment))
            
            # Sort messages by date
            if sort == "latest":
                messages.sort(key=lambda m: m.get("date", ""), reverse=True)
            else:
                messages.sort(key=lambda m: m.get("date", ""))
            
            return {
                "messages": messages,
                "total_count": len(messages),
            }
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        print(f"ERROR in search_emails: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to search messages: {str(exc)}") from exc


def filter_by_sender(
    credential: GmailCredential,
    sender: str,
    sort: str = "latest",
) -> dict:
    """Filter emails by sender."""
    return search_emails(credential, f"from:{sender}", sort)
