# MailOrchestra

An inbox assistant built with FastAPI, React, and PostgreSQL. Users can create an account, connect their Gmail via OAuth 2.0, and fetch unread messages parsed into clean plain text.

> **Status:** Early development (local dev only). Gmail access is strictly read-only—messages are never modified or marked as read.

## Core Architecture & Stack

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
* **Backend:** FastAPI, SQLAlchemy 2.0 (async), PostgreSQL 17
* **Auth & Security:** Argon2 password hashing, Fernet encryption for OAuth tokens at rest, HTTP-only session cookies with CSRF protection
* **Integrations:** Google Gmail API (`gmail.readonly`), BeautifulSoup4 for HTML-to-text parsing
* **Infrastructure:** Docker & Docker Compose

## Quick Start

### Using Docker Compose (Recommended)

1. Copy the example environment file and configure your secrets and Google OAuth credentials:
   ```bash
   cp .env.example .env
   ```
2. Start the database, backend, and frontend containers:
   ```bash
   docker-compose up --build
   ```
   * **Frontend:** `http://localhost:5173`
   * **Backend API:** `http://localhost:8000` (Docs at `/docs`)

### Manual Local Setup

**Prerequisites:** Python 3.12+, Node.js 20+, and a running PostgreSQL 17 instance.

**Backend:**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -e .
uvicorn app.main:app --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Project Structure

```text
MailOrchestra/
├── backend/
│   ├── app/
│   │   ├── api/routes/     # REST endpoints
│   │   ├── core/           # Config, Argon2/Fernet security, logging
│   │   ├── db/             # SQLAlchemy models & session setup
│   │   └── integration/    # Gmail API & OpenAI clients
│   ├── pyproject.toml
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   └── services/       # API client wrappers
│   └── package.json
└── docker-compose.yml
```

## Roadmap

* [x] User authentication & encrypted Gmail OAuth token storage
* [x] Read-only unread email ingestion and HTML stripping
* [ ] Database migrations (Alembic)
* [ ] Background sync workers
* [ ] AI message triage and RAG-based email search
* [ ] Google Calendar integration
* [ ] Production hardening (rate limiting, email verification, password reset)
