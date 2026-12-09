import httpx
from datetime import datetime
from fastapi import HTTPException

from app.api.routes.auth import TOKEN_URL
from app.core.config import get_settings
from app.core.security import GmailCredential, decrypt
from app.integration.gmail.messages import preprocess_message

GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me"


def _get_access_token(credential: GmailCredential) -> str:
    """Get a fresh access token using the refresh token."""
    settings = get_settings()
    try:
        print(f"[DEBUG] Getting access token for user {credential.user_id}")
        with httpx.Client(timeout=60) as client:
            print(f"[DEBUG] Making token request to {TOKEN_URL}")
            response = client.post(TOKEN_URL, data={
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "refresh_token": decrypt(credential.encrypted_refresh_token),
                "grant_type": "refresh_token",
            })
            print(f"[DEBUG] Token response status: {response.status_code}")
            if response.status_code == 400:
                try:
                    error = response.json().get("error")
                except ValueError:
                    error = None
                if error == "invalid_grant":
                    raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
            response.raise_for_status()
            token = response.json()["access_token"]
            print(f"[DEBUG] Successfully got access token")
            return token
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        print(f"ERROR in _get_access_token: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to get access token: {str(exc)}") from exc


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
    """Mark a single message as read."""
    try:
        print(f"[DEBUG] mark_as_read called for message {message_id}")
        token = _get_access_token(credential)
        headers = {"Authorization": f"Bearer {token}"}
        
        with httpx.Client(timeout=60) as client:
            print(f"[DEBUG] Sending modify request for {message_id}")
            response = client.post(
                f"{GMAIL_API}/messages/{message_id}/modify",
                json={"removeLabelIds": ["UNREAD"]},
                headers=headers,
            )
            print(f"[DEBUG] Response status: {response.status_code}")
            if response.status_code == 401:
                raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
            response.raise_for_status()
            print(f"[DEBUG] Successfully marked {message_id} as read")
            return {"success": True, "message_id": message_id}
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        print(f"ERROR in mark_as_read: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to mark message as read: {str(exc)}") from exc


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
