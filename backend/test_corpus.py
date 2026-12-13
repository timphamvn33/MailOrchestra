#!/usr/bin/env python
"""
Example script to populate and test the email corpus with RAG.
Run from backend directory: python test_corpus.py
"""

import sys
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent))

from app.agents.agent1_email_analysis.classifier import classify_email, _get_corpus_manager
from app.agents.agent1_email_analysis.corpus_builder import (
    add_email_to_corpus,
    get_corpus_stats,
    clear_corpus,
)


def test_corpus_building():
    """Test building and using corpus."""

    print("=" * 60)
    print("EMAIL CLASSIFIER + RAG CORPUS TEST")
    print("=" * 60)

    # Sample emails to build corpus
    sample_emails = [
        {
            "subject": "Invoice #12345 - ABC Company",
            "body": "Your invoice is ready. Amount due: $500. Due date: Next Friday.",
            "category": "billing",
        },
        {
            "subject": "Meeting Tomorrow at 2 PM",
            "body": "Hi, can we schedule a meeting tomorrow at 2 PM to discuss the project?",
            "category": "appointment",
        },
        {
            "subject": "Limited Time Offer - 50% Off!",
            "body": "Don't miss out! Get 50% off everything this weekend only.",
            "category": "promotion",
        },
        {
            "subject": "URGENT: Account Verification Required",
            "body": "Click here to verify your account immediately or it will be suspended.",
            "category": "scam",
        },
        {
            "subject": "Project Update",
            "body": "Here's the latest status on the Q4 project deliverables.",
            "category": "work",
        },
    ]

    # 1. Clear old corpus (optional)
    print("\n1. Clearing old corpus...")
    clear_corpus()
    print("   ✓ Corpus cleared")

    # 2. Build corpus from samples
    print("\n2. Building corpus from sample emails...")
    for email in sample_emails:
        add_email_to_corpus(
            subject=email["subject"],
            body=email["body"],
            category=email["category"],
        )
        print(f"   ✓ Added: {email['subject'][:50]}...")

    # 3. Show corpus stats
    print("\n3. Corpus Statistics:")
    stats = get_corpus_stats()
    for key, value in stats.items():
        print(f"   {key}: {value}")

    # 4. Test classification WITH RAG (default)
    print("\n4. Testing Classification WITH RAG:")
    test_email = {
        "subject": "Payment Due Next Week",
        "body": "Your account balance is $1,500 and is due by Friday.",
    }

    result = classify_email(
        subject=test_email["subject"],
        body=test_email["body"],
        user_prompt="Find billing emails",
        use_rag=True,  # Use RAG
    )
    print(f"   Subject: {test_email['subject']}")
    print(f"   Category: {result['category']}")
    print(f"   Is Urgent: {result['is_urgent']}")
    print(f"   Matches Prompt: {result['matches_prompt']}")

    # 5. Test WITHOUT RAG for comparison
    print("\n5. Testing Classification WITHOUT RAG (for comparison):")
    result_no_rag = classify_email(
        subject=test_email["subject"],
        body=test_email["body"],
        user_prompt="Find billing emails",
        use_rag=False,  # No RAG
    )
    print(f"   Category: {result_no_rag['category']}")
    print(f"   Is Urgent: {result_no_rag['is_urgent']}")
    print(f"   Matches Prompt: {result_no_rag['matches_prompt']}")

    print("\n" + "=" * 60)
    print("✓ TEST COMPLETE")
    print("=" * 60)
    print("\nCorpus files location:")
    print(f"  - Corpus data: {_get_corpus_manager().corpus_path}")
    print(f"  - Vector DB: {Path(_get_corpus_manager().corpus_path).parent / 'chroma_db'}")
    print("\nNext: Run your FastAPI app and use /api/classify endpoint")
    print("      Corpus will auto-build as you classify emails!")


if __name__ == "__main__":
    test_corpus_building()
