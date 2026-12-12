import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from cryptography.fernet import Fernet
from fastapi import Depends, HTTPException, Request
from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.config import get_settings
from app.db.database import Base, get_db

password_hasher = PasswordHasher()


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def encrypt(value: str) -> str:
    return Fernet(get_settings().token_encryption_key.encode()).encrypt(value.encode()).decode()


def decrypt(value: str) -> str:
    return Fernet(get_settings().token_encryption_key.encode()).decrypt(value.encode()).decode()


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(512))


class LoginSession(Base):
    __tablename__ = "login_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime)


class GmailCredential(Base):
    __tablename__ = "gmail_credentials"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    encrypted_refresh_token: Mapped[str] = mapped_column(Text)


class OAuthAttempt(Base):
    __tablename__ = "oauth_attempts"
    state_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    session_hash: Mapped[str] = mapped_column(ForeignKey("login_sessions.token_hash", ondelete="CASCADE"), index=True)
    encrypted_verifier: Mapped[str] = mapped_column(Text)
    expires_at: Mapped[datetime] = mapped_column(DateTime)


def create_session(db: Session, user: User) -> str:
    token = secrets.token_urlsafe(32)
    db.add(LoginSession(token_hash=digest(token), user_id=user.id, expires_at=now() + timedelta(days=7)))
    db.commit()
    return token


def current_session(request: Request, db: Session = Depends(get_db)) -> LoginSession:
    token = request.cookies.get("mailorchestra_session")
    session = db.get(LoginSession, digest(token)) if token else None
    if session is None or session.expires_at <= now():
        raise HTTPException(status_code=401, detail="Sign in required")
    return session

def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get("mailorchestra_session")
    session = db.get(LoginSession, digest(token)) if token else None
    if session is None or session.expires_at <= now():
        raise HTTPException(status_code=401, detail="Sign in required")
    return db.get(User, session.user_id) if session else None


def set_session_cookie(response, token: str):
    response.set_cookie(
        "mailorchestra_session", token, max_age=15 * 60,
        httponly=True, secure=get_settings().cookie_secure, samesite="lax", path="/",
    )