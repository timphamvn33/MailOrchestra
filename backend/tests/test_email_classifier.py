import json
from unittest.mock import MagicMock

import pytest
from pydantic import ValidationError

from app.agents.agent1_email_analysis import classifier
from app.agents.agent1_email_analysis.classifier import classify_email


def result(category="other", is_urgent=False, matches_prompt=True):
    return json.dumps({"category": category, "is_urgent": is_urgent, "matches_prompt": matches_prompt})


@pytest.fixture(autouse=True)
def no_vector_db(monkeypatch):
    monkeypatch.setattr(classifier, "_default_corpus_manager", classifier.CorpusManager(use_vector_db=False))


@pytest.fixture
def gemini(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    client = MagicMock()
    factory = MagicMock(return_value=client)
    monkeypatch.setattr(classifier.genai, "Client", factory)
    classifier._client_for.cache_clear()
    yield factory, client
    classifier._client_for.cache_clear()


@pytest.mark.parametrize(
    ("subject", "body", "category"),
    [
        ("Invoice", "Your sample invoice is due tomorrow.", "billing"),
        ("Verify your account", "Send your password to claim a prize.", "scam"),
        ("Meeting", "Can we meet on Tuesday?", "appointment"),
    ],
)
def test_classifies_supplied_text(gemini, subject, body, category):
    factory, client = gemini
    client.models.generate_content.return_value.text = result(category, is_urgent=True)

    assert classify_email(subject, body, "find urgent") == {
        "category": category, "is_urgent": True, "matches_prompt": True,
    }
    factory.assert_called_once_with(api_key="test-key")
    kwargs = client.models.generate_content.call_args.kwargs
    assert kwargs["model"] == "gemini-3.5-flash-lite"
    assert f"Subject: {subject}" in kwargs["contents"]
    assert "User filter request: find urgent" in kwargs["contents"]
    assert kwargs["config"].response_mime_type == "application/json"


def test_schema_has_no_additional_properties_rejected_by_gemini(gemini):
    _, client = gemini
    client.models.generate_content.return_value.text = result()
    classify_email("Example", "Synthetic message")
    schema = client.models.generate_content.call_args.kwargs["config"].response_json_schema
    assert "additionalProperties" not in json.dumps(schema)


def test_long_body_is_truncated_not_rejected(gemini):
    _, client = gemini
    client.models.generate_content.return_value.text = result()
    classify_email("Example", "x" * 50000)
    contents = client.models.generate_content.call_args.kwargs["contents"]
    assert len(contents) < 3200


def test_redacts_numbers_and_amounts_before_sending(gemini):
    _, client = gemini
    client.models.generate_content.return_value.text = result()
    classify_email("Card 12345678", "Pay $25.00 now")
    contents = client.models.generate_content.call_args.kwargs["contents"]
    assert "12345678" not in contents and "$25.00" not in contents


def test_rejects_empty_input_before_calling_gemini(gemini):
    client = gemini[1]
    with pytest.raises(ValueError, match="Subject or body"):
        classify_email(" ", "")
    client.models.generate_content.assert_not_called()


def test_rejects_missing_api_key(monkeypatch, gemini):
    factory, _ = gemini
    monkeypatch.delenv("GEMINI_API_KEY")
    with pytest.raises(ValueError, match="GEMINI_API_KEY"):
        classify_email("Example", "Synthetic message")
    factory.assert_not_called()


@pytest.mark.parametrize(
    "response",
    ["", '{"category":"unknown","is_urgent":false,"matches_prompt":true}', "not json"],
)
def test_rejects_missing_or_invalid_model_response(gemini, response):
    _, client = gemini
    client.models.generate_content.return_value.text = response
    with pytest.raises((ValueError, ValidationError)):
        classify_email("Example", "Synthetic message")


def test_propagates_provider_error(gemini):
    _, client = gemini
    client.models.generate_content.side_effect = RuntimeError("Provider unavailable")
    with pytest.raises(RuntimeError, match="Provider unavailable"):
        classify_email("Example", "Synthetic message")
