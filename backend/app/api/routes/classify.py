import asyncio
import json
from collections.abc import AsyncIterator

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.agents.agent1_email_analysis.classifier import (
    classify_email,
    is_category_prompt,
    retrieve_similar_batch,
)
from app.agents.agent1_email_analysis.corpus_builder import add_batch_to_corpus
from app.core.security import GmailCredential, get_current_user
from app.db.database import get_db
from app.integration.gmail.client.client import get_unread_dto

router = APIRouter()

# Limits concurrent Gemini calls to stay within API rate limits
MAX_CONCURRENT_CLASSIFICATIONS = 25
# Newest unread emails to classify per request; bounds Gmail API quota use and Gemini cost
MAX_EMAILS_PER_REQUEST = 50


class ClassifyRequest(BaseModel):
    prompt: str


_classification_cache: dict[str, dict[str, str | bool]] = {}


def _add_to_corpus(emails: list[dict[str, str]]) -> None:
    try:
        add_batch_to_corpus(emails)
    except Exception as e:
        print(f"Warning: Failed to add emails to corpus: {e}")


async def _classify_events(
    messages: list[dict], clean_prompt: str, background_tasks: BackgroundTasks
) -> AsyncIterator[dict]:
    """Yield a "start" event, one "progress" event per email as it finishes, then "done" (or "error")."""
    use_rag = not is_category_prompt(clean_prompt)
    semaphore = asyncio.Semaphore(MAX_CONCURRENT_CLASSIFICATIONS)
    attempted = 0
    failed = 0
    corpus_additions: list[dict[str, str]] = []

    def prepare(msg: dict) -> dict | None:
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
        return {
            "msg": msg,
            "msg_id": msg_id,
            "subject": subject,
            "body": body,
            "cache_key": cache_key,
            "classification": _classification_cache.get(cache_key) if cache_key else None,
            "similar_texts": None,
        }

    prepared = [item for item in map(prepare, messages) if item is not None]
    total = len(prepared)
    yield {"type": "start", "total": total}

    # Embed every uncached email in one batched pass; per-email (or threaded) embedding is far slower.
    pending = [item for item in prepared if item["classification"] is None]
    if use_rag and pending:
        similar = await asyncio.to_thread(
            retrieve_similar_batch,
            [(item["subject"][:1000], item["body"][:2000]) for item in pending],
        )
        for item, texts in zip(pending, similar):
            item["similar_texts"] = texts

    async def analyze_single(item: dict) -> dict | None:
        nonlocal attempted, failed
        subject, body, msg_id = item["subject"], item["body"], item["msg_id"]
        classification = item["classification"]

        if classification is None:
            attempted += 1
            try:
                async with semaphore:
                    classification = await asyncio.to_thread(
                        classify_email,
                        subject[:1000],
                        body[:2000],
                        clean_prompt,
                        similar_texts=item["similar_texts"],
                    )
                if item["cache_key"]:
                    _classification_cache[item["cache_key"]] = classification
            except Exception as exc:
                failed += 1
                import traceback
                print(f"CLASSIFY ERROR for message {msg_id}: {type(exc).__name__}: {str(exc)}")
                traceback.print_exc()
                return None

        if classification.get("matches_prompt"):
            # Exact-category prompts skip RAG, so they don't feed the corpus either.
            if use_rag:
                corpus_additions.append(
                    {"subject": subject, "body": body, "category": str(classification["category"])}
                )

            msg = item["msg"]
            return {
                "id": msg_id,
                "subject": subject or "(No subject)",
                "sender": msg.get("sender") or msg.get("from") or "Unknown sender",
                "category": str(classification["category"]),
                "is_urgent": bool(classification.get("is_urgent", False)),
            }
        return None

    tasks = [asyncio.create_task(analyze_single(item)) for item in prepared]
    count = 0
    try:
        for done, finished in enumerate(asyncio.as_completed(tasks), start=1):
            result = await finished
            if result is not None:
                count += 1
            yield {"type": "progress", "done": done, "total": total, "result": result}
    finally:
        # Client disconnected or generator closed early: stop waiting on unfinished emails.
        for task in tasks:
            task.cancel()

    if corpus_additions:
        # Embedding + saving is slow and the user doesn't need to wait for it.
        background_tasks.add_task(_add_to_corpus, corpus_additions)

    if attempted and failed == attempted:
        yield {"type": "error", "detail": "The classification service failed. Please try again."}
        return

    yield {"type": "done", "filter": clean_prompt or "all", "count": count, "failed": failed}


async def _start_classification(
    request: ClassifyRequest, background_tasks: BackgroundTasks, db: Session, current_user
) -> AsyncIterator[dict]:
    credential = (
        db.query(GmailCredential)
        .filter(GmailCredential.user_id == current_user.id)
        .first()
    )
    if not credential:
        raise HTTPException(status_code=400, detail="Gmail account is not connected")

    messages = await asyncio.to_thread(
        get_unread_dto,
        credential=credential,
        inbox_only=True,
        max_results=MAX_EMAILS_PER_REQUEST,
    )
    return _classify_events(messages, request.prompt.strip(), background_tasks)


@router.post("/api/classify")
async def classify_unread_emails(
    request: ClassifyRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    events = await _start_classification(request, background_tasks, db, current_user)
    results = []
    async for event in events:
        if event["type"] == "progress" and event["result"] is not None:
            results.append(event["result"])
        elif event["type"] == "error":
            raise HTTPException(status_code=502, detail=event["detail"])
        elif event["type"] == "done":
            return {
                "filter": event["filter"],
                "count": event["count"],
                "failed": event["failed"],
                "results": results,
            }


@router.post("/api/classify/stream")
async def classify_unread_emails_stream(
    request: ClassifyRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Same as /api/classify, but streams NDJSON events so the UI can show results as they finish."""
    # Gmail credential lookup and fetch happen before streaming starts, so auth/connection
    # problems still return normal HTTP errors and the db session isn't used mid-stream.
    events = await _start_classification(request, background_tasks, db, current_user)

    async def ndjson():
        async for event in events:
            yield json.dumps(event) + "\n"

    return StreamingResponse(
        ndjson(),
        media_type="application/x-ndjson",
        headers={"X-Accel-Buffering": "no"},
    )
