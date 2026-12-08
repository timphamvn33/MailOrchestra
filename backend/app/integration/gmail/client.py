import httpx
from fastapi import HTTPException

from app.api.routes.auth import TOKEN_URL
from app.core.config import get_settings
from app.core.security import GmailCredential, decrypt
from app.integration.gmail.messages import preprocess_message

GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me"


def get_unread(credential: GmailCredential, page_token: str | None) -> dict:
    settings = get_settings()
    try:
        with httpx.Client(timeout=20) as client:
            response = client.post(TOKEN_URL, data={
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "refresh_token": decrypt(credential.encrypted_refresh_token),
                "grant_type": "refresh_token",
            })
            if response.status_code == 400:
                try:
                    error = response.json().get("error")
                except ValueError:
                    error = None
                if error == "invalid_grant":
                    raise HTTPException(status_code=401, detail="Gmail authorization expired; reconnect Gmail")
            response.raise_for_status()
            token = response.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}
            params = {"q": "is:unread", "maxResults": 25}
            if page_token:
                params["pageToken"] = page_token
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
            return {"messages": messages, "next_page_token": result.get("nextPageToken")}
    except HTTPException:
        raise
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        import traceback
        print(f"ERROR in get_unread: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Unable to retrieve Gmail messages: {str(exc)}") from exc