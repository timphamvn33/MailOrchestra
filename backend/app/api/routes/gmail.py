from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import GmailCredential, LoginSession, current_session
from app.db.database import get_db
from app.integration.gmail.client.client import (
    get_unread,
    get_message_detail,
    mark_as_read,
    mark_as_unread,
    delete_email,
    archive_email,
    star_email,
    search_emails,
    filter_by_sender,
)

router = APIRouter(prefix="/api/gmail", tags=["gmail"])
PAGE_SIZE = 25


@router.get("/unread")
def unread(
    page_token: str | None = Query(default=None, max_length=2048),
    page_size: int = Query(default=PAGE_SIZE, ge=1, le=50),
    sort: str = Query(default="latest", pattern="^(latest|oldest)$"),
    start_date: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    end_date: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    inbox_only: bool = Query(default=False),
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return get_unread(credential, page_token, sort, start_date, end_date, inbox_only, page_size)


@router.get("/messages/{message_id}")
def message_detail(
    message_id: str,
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return get_message_detail(credential, message_id)


@router.post("/messages/{message_id}/read")
def read_message(
    message_id: str,
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    """Mark a message as read."""
    print(f"[DEBUG] read_message endpoint called for {message_id}")
    try:
        credential = db.get(GmailCredential, session.user_id)
        print(f"[DEBUG] Got credential: {credential is not None}")
        if credential is None:
            raise HTTPException(status_code=400, detail="Connect Gmail first")
        print(f"[DEBUG] Calling mark_as_read")
        result = mark_as_read(credential, message_id)
        print(f"[DEBUG] mark_as_read returned: {result}")
        return result
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        print(f"ERROR in read_message: {type(exc).__name__}: {exc}")
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Error: {str(exc)}") from exc


@router.post("/messages/{message_id}/unread")
def unread_message(
    message_id: str,
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    """Mark a message as unread."""
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return mark_as_unread(credential, message_id)


@router.delete("/messages/{message_id}")
def delete_message(
    message_id: str,
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    """Move a message to Gmail Trash."""
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return delete_email(credential, message_id)


@router.post("/messages/{message_id}/archive")
def archive_message(
    message_id: str,
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    """Archive a message (remove from inbox)."""
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return archive_email(credential, message_id)


@router.post("/messages/{message_id}/star")
def star_message(
    message_id: str,
    starred: bool = Query(default=True),
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    """Star or unstar a message."""
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return star_email(credential, message_id, starred)


@router.get("/search")
def search(
    q: str = Query(..., min_length=1),
    sort: str = Query(default="latest", pattern="^(latest|oldest)$"),
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return search_emails(credential, q, sort)


@router.get("/from/{sender}")
def by_sender(
    sender: str,
    sort: str = Query(default="latest", pattern="^(latest|oldest)$"),
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    """Filter emails by sender."""
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return filter_by_sender(credential, sender, sort)