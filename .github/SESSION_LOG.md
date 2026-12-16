# Recent Project State (Dec 8–15, 2026)

## Architecture & Directory Moves
* **Gmail Client:** Moved into `client/` package; unread retrieval now uses a lightweight DTO (`unread_msg_dto.py`) to reduce latency.
* **Classifier UI:** Reorganized into `components/classifier/` (includes new welcome screen, streaming classification results, and updated `categoryColors`).
* **Local Dev:** Uses SQLite (`backend/mailorchestra.db`) and requires `credentials: include` on frontend requests.

## Active Features & Endpoints
* **Classify API:** `classify-email` chat endpoint backed by Gemini, using a vector DB (ChromaDB) for RAG (`test_corpus.py` and corpus builder included).
* **Classifier Instructions:** Updated `system_instruction` to support expanded categories, urgency flags, and prompt filtering.
* **Email Actions:** Endpoints for message actions and auto-reloading filters are documented in `API_ENDPOINTS.md`.