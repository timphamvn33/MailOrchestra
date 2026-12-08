from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


@lru_cache
def get_engine():
    return create_engine(get_settings().database_url, pool_pre_ping=True)


def get_db():
    with Session(get_engine()) as db:
        yield db


def init_db():
    """Initialize database tables. Only creates tables if they don't exist."""
    # Import models to register them with Base
    from app.core import security  # noqa: F401
    
    engine = get_engine()
    
    # Create all tables (SQLAlchemy checks if they exist first)
    # Using checkfirst=True (default) to avoid recreating existing tables
    try:
        Base.metadata.create_all(engine, checkfirst=True)
    except Exception as e:
        print(f"Warning: Could not initialize database: {e}")
        # Don't fail on startup if DB init has issues
        pass