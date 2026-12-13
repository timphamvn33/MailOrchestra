import asyncio
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.agents.agent1_email_analysis.classifier import classify_email
from app.core.security import GmailCredential, get_current_user
from app.db.database import get_db
from app.integration.gmail.client import get_unread

router = APIRouter()

# Limits concurrent Gemini calls to stay within API rate limits
MAX_CONCURRENT_CLASSIFICATIONS = 5


class ClassifyRequest(BaseModel):
    prompt: str


_classification_cache: dict[str, dict[str, str | bool]] = {}


@router.post("/api/classify")
async def classify_unread_emails(
    request: ClassifyRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    credential = (
        db.query(GmailCredential)
        .filter(GmailCredential.user_id == current_user.id)
        .first()
    )
    if not credential:
        raise HTTPException(status_code=400, detail="Gmail account is not connected")

    unread_page = await asyncio.to_thread(
        get_unread,
        credential=credential,
        inbox_only=True,
    )
    messages = unread_page.get("messages", [])
    clean_prompt = request.prompt.strip()
    semaphore = asyncio.Semaphore(MAX_CONCURRENT_CLASSIFICATIONS)
    attempted = 0
    failed = 0

    async def analyze_single(msg: dict) -> dict | None:
        nonlocal attempted, failed
        subject = (msg.get("subject") or "").strip()
        body = (
            msg.get("body")
            or msg.get("plain_text")
            or msg.get("text_body")
            or msg.get("text")
            or msg.get("snippet")
            or ""
        ).strip()

        if not subject and not body:
            return None

        msg_id = str(msg.get("id", ""))
        cache_key = f"{msg_id}:{clean_prompt.lower()}" if msg_id else ""

        if cache_key and cache_key in _classification_cache:
            classification = _classification_cache[cache_key]
        else:
            attempted += 1
            try:
                async with semaphore:
                    classification = await asyncio.to_thread(
                        classify_email,
                        subject[:1000],
                        body[:2000],
                        clean_prompt,
                    )
                if cache_key:
                    _classification_cache[cache_key] = classification
            except Exception as exc:
                failed += 1
                import traceback
                print(f"CLASSIFY ERROR for message {msg_id}: {type(exc).__name__}: {str(exc)}")
                traceback.print_exc()
                return None

        if classification.get("matches_prompt"):
            # Auto-add classified emails to RAG corpus (lazy import to avoid circular dependency)
            try:
                from app.agents.agent1_email_analysis.corpus_builder import add_email_to_corpus
                add_email_to_corpus(
                    subject=subject,
                    body=body,
                    category=str(classification["category"])
                )
            except Exception as e:
                print(f"Warning: Failed to add email to corpus: {e}")

            return {
                "id": msg_id,
                "subject": subject or "(No subject)",
                "sender": msg.get("sender") or msg.get("from") or "Unknown sender",
                "category": str(classification["category"]),
                "is_urgent": bool(classification.get("is_urgent", False)),
            }
        return None

    classified = await asyncio.gather(*(analyze_single(m) for m in messages))
    results = [item for item in classified if item is not None]

    if attempted and failed == attempted:
        raise HTTPException(status_code=502, detail="The classification service failed. Please try again.")

    return {
        "filter": clean_prompt or "all",
        "count": len(results),
        "failed": failed,
        "results": results,
    }
