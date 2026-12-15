from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
import httpx


def _extract_headers(payload: dict) -> dict[str, str]:
    return {
        h["name"].lower(): h["value"]
        for h in payload.get("headers", [])
        if "name" in h and "value" in h
    }


def _to_unread_dto(raw: dict) -> dict:
    headers = _extract_headers(raw.get("payload", {}))
    raw_date = headers.get("date", "")
    try:
        iso_date = parsedate_to_datetime(raw_date).isoformat() if raw_date else ""
    except (TypeError, ValueError):
        iso_date = raw_date

    return {
        "id": raw["id"],
        "thread_id": raw.get("threadId", ""),
        "subject": headers.get("subject", ""),
        "sender": headers.get("from", ""),
        "date": iso_date,
        "snippet": raw.get("snippet", ""),
    }


def fetch_unread_dtos(
    http: httpx.Client,
    workers: ThreadPoolExecutor,
    gmail_api: str,
    token: str,
    sort: str = "latest",
    start_date: str | None = None,
    end_date: str | None = None,
    inbox_only: bool = False,
    include_snippet: bool = True,
    max_results: int | None = None,
) -> list[dict]:
    headers = {"Authorization": f"Bearer {token}"}

    query_parts = ["is:unread"]
    if inbox_only:
        query_parts.append("in:inbox")
    if start_date:
        query_parts.append(f"after:{start_date}")
    if end_date:
        query_parts.append(f"before:{end_date}")

    base_params = {"q": " ".join(query_parts)}

    fields = (
        "id,threadId,internalDate,snippet,payload/headers"
        if include_snippet
        else "id,threadId,internalDate,payload/headers"
    )
    detail_params: list[tuple[str, str]] = [
        ("format", "metadata"),
        ("metadataHeaders", "Subject"),
        ("metadataHeaders", "From"),
        ("metadataHeaders", "Date"),
        ("fields", fields),
    ]

    raw_entries: list[dict] = []
    page_token: str | None = None

    # Gmail lists newest first, so a cap keeps the most recent messages. Every listed message
    # costs one more API call below, so an uncapped inbox with thousands of unread exhausts the quota.
    while max_results is None or len(raw_entries) < max_results:
        remaining = 500 if max_results is None else max_results - len(raw_entries)
        params = {**base_params, "maxResults": min(500, remaining)}
        if page_token:
            params["pageToken"] = page_token
        response = http.get(f"{gmail_api}/messages", params=params, headers=headers)
        response.raise_for_status()
        result = response.json()
        raw_entries.extend(result.get("messages", []))
        page_token = result.get("nextPageToken")
        if not page_token:
            break

    def fetch_dto(entry: dict) -> dict:
        message_id = entry["id"]
        detail = http.get(
            f"{gmail_api}/messages/{message_id}",
            params=detail_params,
            headers=headers,
        )
        detail.raise_for_status()
        return _to_unread_dto(detail.json())

    items = list(workers.map(fetch_dto, raw_entries))
    items.sort(key=lambda m: m.get("date", ""), reverse=sort == "latest")
    return items
