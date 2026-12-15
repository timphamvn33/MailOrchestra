import asyncio
import base64
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from cryptography.fernet import Fernet
from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import GmailCredential, decrypt
from app.db.database import get_engine, init_db
from app.integration.gmail.messages import preprocess_message
from app.main import app
from sqlalchemy.orm import Session


@pytest.fixture
def configured(monkeypatch, tmp_path):
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_unread_cache", {})
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'test.db').as_posix()}")
    monkeypatch.setenv("APP_ORIGIN", "http://localhost:5173")
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "client-secret")
    monkeypatch.setenv("GOOGLE_REDIRECT_URI", "http://localhost:5173/api/auth/google/callback")
    monkeypatch.setenv("TOKEN_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("COOKIE_SECURE", "false")
    get_settings.cache_clear()
    get_engine.cache_clear()
    init_db()
    yield
    with gmail_client._unread_cache_lock:
        for _, _, timer in gmail_client._unread_cache.values():
            timer.cancel()
        gmail_client._unread_cache.clear()
    get_engine().dispose()
    get_engine.cache_clear()
    get_settings.cache_clear()


def test_backend_startup(configured):
    async def run():
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://localhost:5173") as client:
                assert (await client.get("/api/health")).json() == {"status": "ok"}

    asyncio.run(run())


def test_oauth_credentials_are_encrypted_and_isolated(configured, monkeypatch):
    def exchange(url, data, timeout):
        assert url == "https://oauth2.googleapis.com/token"
        assert data["code_verifier"]
        return httpx.Response(200, json={
            "refresh_token": "private-refresh-token",
            "scope": "https://www.googleapis.com/auth/gmail.readonly",
        }, request=httpx.Request("POST", url))

    monkeypatch.setattr("app.api.routes.auth.httpx.post", exchange)

    async def run():
        transport = httpx.ASGITransport(app=app)
        async with (
            httpx.AsyncClient(transport=transport, base_url="http://localhost:5173") as alice,
            httpx.AsyncClient(transport=transport, base_url="http://localhost:5173") as bob,
        ):
            origin = {"Origin": "http://localhost:5173"}
            data = {"email": "alice@example.com", "password": "a-strong-password"}
            assert (await alice.post("/api/auth/signup", json=data)).status_code == 403
            signup = await alice.post("/api/auth/signup", json=data, headers=origin)
            assert signup.status_code == 201
            assert "httponly" in signup.headers["set-cookie"].lower()
            assert (await bob.post("/api/auth/signup", json={"email": "bob@example.com", "password": "another-password"}, headers=origin)).status_code == 201
            start = await alice.post("/api/auth/google/start", headers=origin)
            query = parse_qs(urlparse(start.json()["authorization_url"]).query)
            assert query["code_challenge_method"] == ["S256"]
            state = query["state"][0]
            assert (await bob.get("/api/auth/google/callback", params={"state": state, "code": "code"})).status_code == 400
            assert (await alice.get("/api/auth/google/callback", params={"state": state, "code": "code"})).status_code == 303
            assert (await alice.get("/api/auth/google/callback", params={"state": state, "code": "code"})).status_code == 400
            assert (await alice.get("/api/auth/me")).json()["gmail_connected"] is True
            assert (await bob.get("/api/auth/me")).json()["gmail_connected"] is False
            assert (await bob.get("/api/gmail/unread")).status_code == 400
            assert (await alice.post("/api/auth/logout", headers=origin)).status_code == 204
            assert (await alice.get("/api/auth/me")).status_code == 401

    asyncio.run(run())
    with Session(get_engine()) as db:
        credential = db.scalar(select(GmailCredential))
        assert credential is not None
        assert "private-refresh-token" not in credential.encrypted_refresh_token
        assert decrypt(credential.encrypted_refresh_token) == "private-refresh-token"


def test_login_and_oauth_failure(configured, monkeypatch):
    def exchange(url, data, timeout):
        return httpx.Response(200, json={"scope": "https://www.googleapis.com/auth/gmail.readonly"}, request=httpx.Request("POST", url))

    monkeypatch.setattr("app.api.routes.auth.httpx.post", exchange)

    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://localhost:5173") as client:
            origin = {"Origin": "http://localhost:5173"}
            data = {"email": "alice@example.com", "password": "a-strong-password"}
            assert (await client.post("/api/auth/signup", json=data, headers=origin)).status_code == 201
            assert (await client.post("/api/auth/logout", headers=origin)).status_code == 204
            assert (await client.post("/api/auth/login", json={**data, "password": "wrong-password"}, headers=origin)).status_code == 401
            assert (await client.post("/api/auth/login", json=data, headers=origin)).status_code == 200
            result = await client.post("/api/auth/google/start", headers=origin)
            state = parse_qs(urlparse(result.json()["authorization_url"]).query)["state"][0]
            assert (await client.get("/api/auth/google/callback", params={"state": state, "code": "code"})).status_code == 502
            assert (await client.get("/api/auth/me")).json()["gmail_connected"] is False
            assert (await client.get("/api/auth/google/callback", params={"state": state, "code": "code"})).status_code == 400

    asyncio.run(run())


def encoded(text):
    return base64.urlsafe_b64encode(text.encode()).decode().rstrip("=")


def test_preprocess_alternative_html_and_attachments():
    message = {
        "id": "123", "snippet": "Preview", "labelIds": ["UNREAD", "STARRED"],
        "payload": {
            "mimeType": "multipart/mixed",
            "headers": [
                {"name": "From", "value": "Sender <sender@example.com>"},
                {"name": "Subject", "value": "Hello"},
                {"name": "Date", "value": "Wed, 2 Dec 2026 10:00:00 +0000"},
            ],
            "parts": [
                {"mimeType": "multipart/alternative", "parts": [
                    {"mimeType": "text/plain", "body": {"attachmentId": "inline"}},
                    {"mimeType": "text/html", "body": {"data": encoded("<p>Duplicate</p>")}},
                ]},
                {"mimeType": "text/plain", "filename": "attachment.txt", "body": {"data": encoded("secret attachment")}},
            ],
        },
    }
    result = preprocess_message(message, lambda attachment_id: encoded("Hello  there\n> old reply"))
    assert result == {
        "id": "123", "sender": "Sender <sender@example.com>", "subject": "Hello",
        "date": "Wed, 2 Dec 2026 10:00:00 +0000", "snippet": "Preview", "body": "Hello there", "starred": True,
    }
    message["labelIds"] = ["UNREAD"]
    assert preprocess_message(message, lambda _: "")["starred"] is False
    message["payload"]["parts"] = [{"mimeType": "text/html", "body": {"data": encoded(
        "<p>Hi &amp; welcome</p><script>hidden()</script><blockquote>old reply</blockquote>"
    )}}]
    assert preprocess_message(message, lambda _: "").get("body") == "Hi & welcome"


def test_unread_gmail_requests_and_pagination(configured, monkeypatch):
    from backend.app.integration.gmail.client import client as gmail_client

    calls = []

    def respond(request):
        calls.append(request)
        if request.url.host == "oauth2.googleapis.com":
            assert b"refresh_token=stored-token" in request.content
            return httpx.Response(200, json={"access_token": "access"})
        assert request.headers["authorization"] == "Bearer access"
        if request.url.path.endswith("/messages"):
            assert request.url.params["q"] == "is:unread"
            assert request.url.params["pageToken"] == "next"
            return httpx.Response(200, json={"messages": [{"id": "m1"}], "nextPageToken": "later"})
        if request.url.path.endswith("/attachments/part"):
            return httpx.Response(200, json={"data": encoded("The body")})
        return httpx.Response(200, json={"id": "m1", "payload": {"mimeType": "text/plain", "body": {"attachmentId": "part"}}})

    monkeypatch.setattr(gmail_client, "_token_cache", {})
    from app.core.security import encrypt
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        credential = GmailCredential(user_id=1, encrypted_refresh_token=encrypt("stored-token"))
        result = gmail_client.get_unread(credential, "next")
        assert gmail_client.get_unread(credential, "next") == result
    assert result["messages"][0]["body"] == "The body"
    assert result["next_page_token"] == "later"
    assert len(calls) == 4
    assert sum(request.url.host == "oauth2.googleapis.com" for request in calls) == 1


def test_archived_unread_message_is_excluded_from_inbox_view(configured, monkeypatch):
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")
    in_inbox = True
    queries = []

    def respond(request):
        nonlocal in_inbox
        if request.method == "POST":
            assert request.url.path.endswith("/messages/m1/modify")
            assert request.content == b'{"removeLabelIds":["INBOX"]}'
            in_inbox = False
            return httpx.Response(200, json={"id": "m1"})
        if request.url.path.endswith("/messages"):
            query = request.url.params["q"]
            queries.append(query)
            visible = in_inbox or "in:inbox" not in query
            return httpx.Response(200, json={"messages": [{"id": "m1"}] if visible else []})
        return httpx.Response(200, json={"id": "m1"})

    real_client = httpx.Client
    credential = GmailCredential(user_id=1, encrypted_refresh_token="credential")
    with real_client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        monkeypatch.setattr(gmail_client.httpx, "Client", lambda **kwargs: real_client(transport=httpx.MockTransport(respond)))
        assert len(gmail_client.get_unread(credential, inbox_only=True)["messages"]) == 1
        gmail_client.archive_email(credential, "m1")
        assert gmail_client.get_unread(credential, inbox_only=True)["messages"] == []
        assert len(gmail_client.get_unread(credential)["messages"]) == 1
    assert queries == ["is:unread in:inbox", "is:unread in:inbox", "is:unread"]


def test_unread_route_passes_inbox_filter(configured, monkeypatch):
    from app.core.security import User

    calls = []

    def get_unread(credential, page_token, sort, start_date, end_date, inbox_only):
        calls.append(inbox_only)
        return {"messages": [], "next_page_token": None, "total_count": 0}

    monkeypatch.setattr("app.api.routes.gmail.get_unread", get_unread)

    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://localhost:5173") as client:
            response = await client.post(
                "/api/auth/signup",
                json={"email": "inbox@example.com", "password": "a-strong-password"},
                headers={"Origin": "http://localhost:5173"},
            )
            assert response.status_code == 201
            with Session(get_engine()) as db:
                user = db.scalar(select(User).where(User.email == "inbox@example.com"))
                assert user is not None
                db.add(GmailCredential(user_id=user.id, encrypted_refresh_token="credential"))
                db.commit()
            assert (await client.get("/api/gmail/unread", params={"inbox_only": "true"})).status_code == 200
            assert (await client.get("/api/gmail/unread")).status_code == 200

    asyncio.run(run())
    assert calls == [True, False]


def test_unread_fetches_all_messages_with_bounded_concurrency(configured, monkeypatch):
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")
    lock = threading.Lock()
    barrier = threading.Barrier(5)
    active = 0
    peak = 0
    requested = []

    def respond(request):
        nonlocal active, peak
        if request.url.path.endswith("/messages"):
            return httpx.Response(200, json={"messages": [{"id": str(i)} for i in range(12)]})
        message_id = request.url.path.rsplit("/", 1)[-1]
        with lock:
            requested.append(message_id)
            active += 1
            peak = max(peak, active)
        try:
            if int(message_id) < 5:
                barrier.wait(timeout=5)
        finally:
            with lock:
                active -= 1
        return httpx.Response(200, json={"id": message_id})

    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        result = gmail_client.get_unread(GmailCredential(user_id=1, encrypted_refresh_token="credential"))
    assert peak == 5
    assert set(requested) == {str(i) for i in range(12)}
    assert len(result["messages"]) == 12


def test_unread_cache_isolated_and_expires(configured, monkeypatch):
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")
    monkeypatch.setattr(gmail_client, "_unread_cache_ttl", 0.15)
    calls = []

    def respond(request):
        calls.append(request)
        return httpx.Response(200, json={"messages": []})

    first = GmailCredential(user_id=1, encrypted_refresh_token="credential-1")
    second = GmailCredential(user_id=2, encrypted_refresh_token="credential-2")
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        page = gmail_client.get_unread(first)
        page["messages"].append({"id": "modified-by-caller"})
        assert gmail_client.get_unread(first)["messages"] == []
        gmail_client.get_unread(second)
        gmail_client.get_unread(first, page_token="next")
        gmail_client.get_unread(first, start_date="2026-01-01")
        first.encrypted_refresh_token = "reconnected"
        gmail_client.get_unread(first)
        assert len(calls) == 5
        time.sleep(0.2)
        assert not gmail_client._unread_cache
        gmail_client.get_unread(first)
        assert len(calls) == 6


@pytest.mark.parametrize("status", [200, 302, 401, 403, 429, 500])
def test_delete_message_moves_to_trash_and_reports_errors(configured, monkeypatch, status):
    from fastapi import HTTPException
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")
    credential = GmailCredential(user_id=1, encrypted_refresh_token="credential")

    def respond(request):
        assert request.method == "POST"
        assert request.url.path.endswith("/messages/message-id/trash")
        assert request.headers["authorization"] == "Bearer access"
        assert request.content == b""
        return httpx.Response(status, json={"error": "sensitive upstream detail"})

    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        if status == 200:
            assert gmail_client.delete_email(credential, "message-id") == {
                "success": True, "message_id": "message-id",
            }
        else:
            with pytest.raises(HTTPException) as exc:
                gmail_client.delete_email(credential, "message-id")
            assert exc.value.status_code == {302: 502, 401: 401, 403: 403, 429: 429, 500: 502}[status]
            assert "sensitive upstream detail" not in exc.value.detail


@pytest.mark.parametrize(("error", "status"), [(httpx.ReadTimeout, 504), (httpx.ConnectError, 502)])
def test_delete_message_reports_network_errors(configured, monkeypatch, error, status):
    from fastapi import HTTPException
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")

    def respond(request):
        raise error("network failure", request=request)

    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        with pytest.raises(HTTPException) as exc:
            gmail_client.delete_email(GmailCredential(user_id=1, encrypted_refresh_token="credential"), "message-id")
    assert exc.value.status_code == status


@pytest.mark.parametrize("operation", ["mark_as_read", "mark_as_unread", "delete_email", "archive_email", "star_email"])
def test_unread_cache_invalidated_after_message_actions(configured, monkeypatch, operation):
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")
    calls = []

    def respond(request):
        calls.append(request)
        if request.method == "GET":
            return httpx.Response(200, json={"messages": []})
        return httpx.Response(200, json={})

    real_client = httpx.Client
    credential = GmailCredential(user_id=1, encrypted_refresh_token="credential")
    other = GmailCredential(user_id=2, encrypted_refresh_token="other")
    with real_client(transport=httpx.MockTransport(respond)) as shared:
        monkeypatch.setattr(gmail_client, "_http", shared)
        monkeypatch.setattr(gmail_client.httpx, "Client", lambda **kwargs: real_client(transport=httpx.MockTransport(respond)))
        gmail_client.get_unread(credential)
        gmail_client.get_unread(other)
        getattr(gmail_client, operation)(credential, "m1")
        gmail_client.get_unread(credential)
        gmail_client.get_unread(other)
    assert sum(request.method == "GET" for request in calls) == 3


def test_unread_fetch_started_before_action_does_not_repopulate_cache(configured, monkeypatch):
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")
    listing_started = threading.Event()
    release_listing = threading.Event()
    listings = []

    def respond(request):
        if request.method == "POST":
            return httpx.Response(200, json={})
        listings.append(request)
        if len(listings) == 1:
            listing_started.set()
            assert release_listing.wait(timeout=5)
        return httpx.Response(200, json={"messages": []})

    credential = GmailCredential(user_id=1, encrypted_refresh_token="credential")
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        with ThreadPoolExecutor(max_workers=1) as executor:
            future = executor.submit(gmail_client.get_unread, credential)
            try:
                assert listing_started.wait(timeout=5)
                gmail_client.mark_as_read(credential, "m1")
            finally:
                release_listing.set()
            future.result(timeout=5)
        gmail_client.get_unread(credential)
    assert len(listings) == 2


@pytest.mark.parametrize("failure_point", ["listing", "detail", "attachment"])
@pytest.mark.parametrize("status", [401, 500])
def test_unread_gmail_errors_do_not_return_success(configured, monkeypatch, failure_point, status):
    from fastapi import HTTPException
    from app.core.security import encrypt
    from backend.app.integration.gmail.client import client as gmail_client

    def respond(request):
        if request.url.host == "oauth2.googleapis.com":
            return httpx.Response(200, json={"access_token": "access"})
        if request.url.path.endswith("/messages"):
            point = "listing"
        elif request.url.path.endswith("/attachments/part"):
            point = "attachment"
        else:
            point = "detail"
        if point == failure_point:
            return httpx.Response(status, json={"error": "sensitive upstream detail"})
        if point == "listing":
            return httpx.Response(200, json={"messages": [{"id": "m1"}]})
        if point == "detail":
            return httpx.Response(200, json={
                "id": "m1", "payload": {"mimeType": "text/plain", "body": {"attachmentId": "part"}},
            })
        return httpx.Response(200, json={"data": encoded("The body")})

    monkeypatch.setattr(gmail_client, "_token_cache", {})
    credential = GmailCredential(user_id=1, encrypted_refresh_token=encrypt("stored-token"))
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        with pytest.raises(HTTPException) as exc:
            gmail_client.get_unread(credential)
    assert exc.value.status_code == (401 if status == 401 else 502)
    assert "sensitive upstream detail" not in exc.value.detail
    if status == 401:
        assert str(credential.user_id) not in gmail_client._token_cache


def test_mark_as_read_removes_unread_label(configured, monkeypatch):
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")

    def respond(request):
        assert request.url.path.endswith("/messages/message-id/modify")
        assert request.headers["authorization"] == "Bearer access"
        assert request.content == b'{"removeLabelIds":["UNREAD"]}'
        return httpx.Response(200, json={"id": "message-id"})

    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        assert gmail_client.mark_as_read(GmailCredential(user_id=1), "message-id") == {
            "success": True, "message_id": "message-id",
        }


def test_gmail_access_token_refreshes_after_reconnect(configured, monkeypatch):
    from app.core.security import encrypt
    from backend.app.integration.gmail.client import client as gmail_client

    requests = []

    def respond(request):
        requests.append(request)
        token = "new-access" if b"refresh_token=new-refresh" in request.content else "old-access"
        return httpx.Response(200, json={"access_token": token, "expires_in": 3600})

    monkeypatch.setattr(gmail_client, "_token_cache", {})
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        credential = GmailCredential(user_id=1, encrypted_refresh_token=encrypt("old-refresh"))
        assert gmail_client._get_access_token(credential) == "old-access"
        assert gmail_client._get_access_token(credential) == "old-access"
        credential.encrypted_refresh_token = encrypt("new-refresh")
        assert gmail_client._get_access_token(credential) == "new-access"
        assert len(requests) == 2


def test_mark_as_read_reports_gmail_status_without_response_body(configured, monkeypatch):
    from fastapi import HTTPException
    from backend.app.integration.gmail.client import client as gmail_client

    monkeypatch.setattr(gmail_client, "_get_access_token", lambda credential: "access")

    def respond(request):
        assert request.url.path.endswith("/messages/message-id/modify")
        assert request.content == b'{"removeLabelIds":["UNREAD"]}'
        return httpx.Response(403, json={"error": {"message": "sensitive upstream detail"}})

    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        monkeypatch.setattr(gmail_client, "_http", client)
        with pytest.raises(HTTPException) as exc:
            gmail_client.mark_as_read(GmailCredential(user_id=1), "message-id")
    assert exc.value.status_code == 502
    assert exc.value.detail == "Unable to mark message as read (Gmail returned HTTP 403)"
