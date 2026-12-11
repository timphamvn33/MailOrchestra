import base64
import re
from email.message import Message
from typing import Any, Callable

from bs4 import BeautifulSoup


def decode_part(part: dict[str, Any], get_attachment: Callable[[str], str]) -> str:
    data = part.get("body", {}).get("data")
    if not data and part.get("body", {}).get("attachmentId"):
        data = get_attachment(part["body"]["attachmentId"])
    if not data:
        return ""
    raw = base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))
    headers = {h["name"].lower(): h["value"] for h in part.get("headers", [])}
    message = Message()
    message["content-type"] = headers.get("content-type", "text/plain; charset=utf-8")
    charset = message.get_content_charset() or "utf-8"
    try:
        return raw.decode(charset, errors="replace")
    except LookupError:
        return raw.decode("utf-8", errors="replace")


def text_from_html(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    for node in soup.select("script, style, head, blockquote, .gmail_quote, .gmail_signature"):
        node.decompose()
    return soup.get_text(separator="\n")


def extract_body(part: dict[str, Any], get_attachment: Callable[[str], str]) -> str:
    if part.get("filename"):
        return ""
    mime = part.get("mimeType", "")
    children = part.get("parts", [])
    if mime == "multipart/alternative":
        for preferred in ("text/plain", "text/html"):
            for child in children:
                if child.get("mimeType") == preferred:
                    text = extract_body(child, get_attachment)
                    if text:
                        return text
        return next((text for child in children if (text := extract_body(child, get_attachment))), "")
    if children:
        return "\n".join(filter(None, (extract_body(child, get_attachment) for child in children)))
    if mime not in ("text/plain", "text/html"):
        return ""
    body = decode_part(part, get_attachment)
    return text_from_html(body) if mime == "text/html" else body


def preprocess_message(message: dict[str, Any], get_attachment: Callable[[str], str]) -> dict[str, str | bool]:
    payload = message.get("payload", {})
    headers = {h["name"].lower(): h["value"] for h in payload.get("headers", [])}
    lines = extract_body(payload, get_attachment).replace("\r\n", "\n").replace("\r", "\n").split("\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in lines if not line.lstrip().startswith(">")]
    text = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
    return {
        "id": message["id"],
        "sender": headers.get("from", ""),
        "subject": headers.get("subject", ""),
        "date": headers.get("date", ""),
        "snippet": message.get("snippet", ""),
        "body": text[:100_000],
        "starred": "STARRED" in message.get("labelIds", []),
    }