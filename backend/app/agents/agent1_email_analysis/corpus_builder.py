"""
Utility to build and manage email corpus for RAG-enhanced classification.
Automatically builds corpus from classified emails.
"""

from pathlib import Path
from app.agents.agent1_email_analysis.classifier import _get_corpus_manager


def add_email_to_corpus(subject: str, body: str, category: str = None) -> None:
    """
    Add a classified email to the corpus for RAG.

    Args:
        subject: Email subject
        body: Email body
        category: Optional category (billing, scam, urgent, etc.)
    """
    cm = _get_corpus_manager()

    # Combine subject and body for better context
    email_text = f"[{category}] {subject}\n{body}" if category else f"{subject}\n{body}"

    cm.add(email_text)
    cm.save()


def add_batch_to_corpus(emails: list[dict]) -> None:
    """
    Add multiple emails to corpus.

    Args:
        emails: List of dicts with keys: subject, body, category (optional)
    """
    cm = _get_corpus_manager()

    for email in emails:
        subject = email.get("subject", "")
        body = email.get("body", "")
        category = email.get("category")

        email_text = f"[{category}] {subject}\n{body}" if category else f"{subject}\n{body}"
        cm.add(email_text)

    cm.save()


def get_corpus_stats() -> dict:
    """Get corpus statistics."""
    cm = _get_corpus_manager()
    corpus = cm.get_corpus()

    return {
        "total_emails": len(corpus),
        "corpus_path": cm.corpus_path,
        "using_vector_db": cm.use_vector_db,
        "vector_db_location": str(Path(cm.corpus_path).parent / "chroma_db") if cm.corpus_path else "./chroma_db"
    }


def clear_corpus() -> None:
    """Clear entire corpus (use with caution!)."""
    cm = _get_corpus_manager()
    cm.clear()
    cm.save()
