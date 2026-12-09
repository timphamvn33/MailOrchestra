import base64
import hashlib
import secrets
from datetime import timedelta
from urllib.parse import urlencode

import httpx
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    GmailCredential, LoginSession, OAuthAttempt, User, create_session,
    current_session, decrypt, digest, encrypt, now, password_hasher,
    set_session_cookie,
)
from app.db.database import get_db

router = APIRouter(prefix="/api/auth", tags=["authentication"])
GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly"
TOKEN_URL = "https://oauth2.googleapis.com/token"


class AccountInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


@router.post("/signup", status_code=201)
def signup(data: AccountInput, response: Response, db: Session = Depends(get_db)):
    user = User(email=data.email.lower(), password_hash=password_hasher.hash(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Account already exists")
    set_session_cookie(response, create_session(db, user))
    return {"email": user.email}


@router.post("/login")
def login(data: AccountInput, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    try:
        valid = user is not None and password_hasher.verify(user.password_hash, data.password)
    except VerificationError:
        valid = False
    if not valid or user is None:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    set_session_cookie(response, create_session(db, user))
    return {"email": user.email}


@router.get("/me")
def me(session: LoginSession = Depends(current_session), db: Session = Depends(get_db)):
    user = db.get(User, session.user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Sign in required")
    gmail_connected = db.get(GmailCredential, user.id) is not None
    return {"email": user.email, "gmail_connected": gmail_connected}


@router.post("/logout", status_code=204)
def logout(response: Response, session: LoginSession = Depends(current_session), db: Session = Depends(get_db)):
    db.execute(delete(OAuthAttempt).where(OAuthAttempt.session_hash == session.token_hash))
    db.delete(session)
    db.commit()
    response.delete_cookie("mailorchestra_session", path="/")


@router.post("/google/start")
def google_start(session: LoginSession = Depends(current_session), db: Session = Depends(get_db)):
    settings = get_settings()
    state = secrets.token_urlsafe(32)
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    db.add(OAuthAttempt(state_hash=digest(state), session_hash=session.token_hash, encrypted_verifier=encrypt(verifier), expires_at=now() + timedelta(minutes=10)))
    db.commit()
    params = {
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "response_type": "code",
        "scope": GMAIL_SCOPE,
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    return {"authorization_url": "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params)}


@router.get("/google/callback")
def google_callback(
    state: str,
    code: str | None = None,
    error: str | None = None,
    session: LoginSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    verifier_encrypted = db.execute(
        delete(OAuthAttempt).where(
            OAuthAttempt.state_hash == digest(state),
            OAuthAttempt.session_hash == session.token_hash,
            OAuthAttempt.expires_at > now(),
        ).returning(OAuthAttempt.encrypted_verifier)
    ).scalar_one_or_none()
    if verifier_encrypted is None:
        raise HTTPException(status_code=400, detail="Invalid or expired OAuth state")
    verifier = decrypt(verifier_encrypted)
    db.commit()
    if error or not code:
        raise HTTPException(status_code=400, detail="Gmail authorization was not completed")
    settings = get_settings()
    try:
        result = httpx.post(TOKEN_URL, data={
            "code": code, "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "redirect_uri": settings.google_redirect_uri, "grant_type": "authorization_code",
            "code_verifier": verifier,
        }, timeout=15)
        result.raise_for_status()
        tokens = result.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(status_code=502, detail="Google token exchange failed")
    if not isinstance(tokens, dict) or not isinstance(tokens.get("scope"), str):
        raise HTTPException(status_code=502, detail="Invalid Google token response")
    refresh_token = tokens.get("refresh_token")
    granted_scopes = tokens["scope"].split()
    if not isinstance(refresh_token, str) or not refresh_token or GMAIL_SCOPE not in granted_scopes:
        raise HTTPException(status_code=502, detail="Google did not grant offline Gmail access; retry connecting")
    credential = db.get(GmailCredential, session.user_id)
    if credential is None:
        credential = GmailCredential(user_id=session.user_id, encrypted_refresh_token=encrypt(refresh_token))
        db.add(credential)
    else:
        credential.encrypted_refresh_token = encrypt(refresh_token)
    db.commit()
    return RedirectResponse(url=settings.app_origin + "/?gmail=connected", status_code=303)