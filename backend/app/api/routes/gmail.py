from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import GmailCredential, LoginSession, current_session
from app.db.database import get_db
from app.integration.gmail.client import get_unread

router = APIRouter(prefix="/api/gmail", tags=["gmail"])


@router.get("/unread")
def unread(
    page_token: str | None = Query(default=None, max_length=2048),
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        raise HTTPException(status_code=400, detail="Connect Gmail first")
    return get_unread(credential, page_token)