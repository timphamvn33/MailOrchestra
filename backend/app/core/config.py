import os
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse

from cryptography.fernet import Fernet
from dotenv import load_dotenv
from pydantic import BaseModel, field_validator, model_validator

# Load .env file from backend directory
backend_dir = Path(__file__).parent.parent.parent
env_file = backend_dir / ".env"
if env_file.exists():
    load_dotenv(env_file)


class Settings(BaseModel):
    database_url: str
    app_origin: str
    google_client_id: str
    google_client_secret: str
    google_redirect_uri: str
    token_encryption_key: str
    cookie_secure: bool = True

    @field_validator(
        "database_url", "app_origin", "google_client_id", "google_client_secret",
        "google_redirect_uri", "token_encryption_key",
    )
    @classmethod
    def required(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("must not be empty")
        return value

    @model_validator(mode="after")
    def validate_security(self):
        Fernet(self.token_encryption_key.encode())
        origin = urlparse(self.app_origin)
        redirect = urlparse(self.google_redirect_uri)
        if origin.scheme not in ("http", "https") or not origin.netloc or origin.path not in ("", "/") or origin.query or origin.fragment:
            raise ValueError("APP_ORIGIN must be an origin without a path")
        if self.app_origin.endswith("/"):
            self.app_origin = self.app_origin[:-1]
        if redirect.scheme != origin.scheme or redirect.netloc != origin.netloc or redirect.path != "/api/auth/google/callback" or redirect.query or redirect.fragment:
            raise ValueError("GOOGLE_REDIRECT_URI must be the same origin and use /api/auth/google/callback")
        if not self.cookie_secure and (origin.scheme != "http" or origin.hostname not in ("localhost", "127.0.0.1")):
            raise ValueError("insecure cookies are allowed only on local HTTP")
        if self.cookie_secure and origin.scheme != "https":
            raise ValueError("secure cookies require HTTPS")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings(
        database_url=os.environ.get("DATABASE_URL", ""),
        app_origin=os.environ.get("APP_ORIGIN", ""),
        google_client_id=os.environ.get("GOOGLE_CLIENT_ID", ""),
        google_client_secret=os.environ.get("GOOGLE_CLIENT_SECRET", ""),
        google_redirect_uri=os.environ.get("GOOGLE_REDIRECT_URI", ""),
        token_encryption_key=os.environ.get("TOKEN_ENCRYPTION_KEY", ""),
        cookie_secure=os.environ.get("COOKIE_SECURE", "true").lower() == "true",
    )