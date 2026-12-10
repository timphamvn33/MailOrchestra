import httpx
import logging
import threading
import time
from datetime import datetime
from fastapi import HTTPException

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
# user_id -> (encrypted_refresh_token, access_token, expires_at_epoch)
_token_cache: dict[str, tuple[str, str, float]] = {}
_token_lock = threading.Lock()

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
) -> dict:
    try:
        token = _get_access_token(credential)
        headers = {"Authorization": f"Bearer {token}"}
        
        # Build query with filters
        query_parts = ["is:unread"]
        
        # Add date filters
        if start_date:
            query_parts.append(f"after:{start_date}")
        if end_date:
            query_parts.append(f"before:{end_date}")
        
        query = " ".join(query_parts)
        
        params = {
            "q": query,
            "maxResults": 25,
            "orderBy": "timestamp",
        }
        
        if page_token:
            params["pageToken"] = page_token
        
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
            
            # Sort messages by date in frontend-desired order
            if sort == "latest":
                # Sort newest first (descending by date)
                messages.sort(key=lambda m: m.get("date", ""), reverse=True)
            else:
                # Sort oldest first (ascending by date)
                messages.sort(key=lambda m: m.get("date", ""))
            
            return {
                "messages": messages,
                "next_page_token": result.get("nextPageToken"),
                "total_count": len(messages),
            }
    except HTTPException:
        raise
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        import traceback
        print(f"ERROR in get_unread: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to retrieve Gmail messages: {str(exc)}") from exc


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


def delete_email(credential: GmailCredential, message_id: str) -> dict:
    """Delete a message permanently."""
    try:
        token = _get_access_token(credential)
        headers = {"Authorization": f"Bearer {token}"}
        
        with httpx.Client(timeout=60) as client:
            response = client.delete(
                f"{GMAIL_API}/messages/{message_id}",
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
        print(f"ERROR in delete_email: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to delete message: {str(exc)}") from exc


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
