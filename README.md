# MailOrchestra

MailOrchestra is an early-stage inbox assistant. Users can create an application
account, connect Gmail separately, and retrieve unread messages prepared as
plain text. Gmail access is read-only; messages are not marked as read or
changed. Calendar, AI analysis, background jobs, and MCP are not implemented.

**Development only:** Do not expose this build publicly yet. Account email
verification, password reset, login abuse/rate limiting, session management,
database migrations, production monitoring, and a deployment security review
are still needed. Google may also require OAuth verification and a security
assessment for the Gmail restricted scope.

## Tech Stack

### Frontend
- **Framework:** React 19 with TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS with Tailwind CSS Vite plugin
- **UI Components:** Lucide React (icons)
- **HTTP Client:** Fetch API

### Backend
- **Framework:** FastAPI 0.115+
- **Server:** Uvicorn 0.30+
- **Database:** PostgreSQL 17 with SQLAlchemy 2.0+ ORM
- **Database Driver:** Psycopg 3.2+ (async-ready PostgreSQL adapter)
- **Authentication:** Argon2 password hashing, Fernet encryption
- **Google Integration:** OAuth 2.0 for Gmail API (read-only access)
- **HTTP Client:** HTTPX 0.27+
- **Email Processing:** BeautifulSoup 4.12+ for HTML parsing
- **Email Validation:** email-validator 2+

### Infrastructure
- **Containerization:** Docker & Docker Compose
- **Database:** PostgreSQL 17 (Alpine)
- **Python:** 3.12+
- **Node.js:** 20+ (for frontend)

### Security
- **Password Hashing:** Argon2-CFFI
- **Token Encryption:** Cryptography (Fernet)
- **CORS:** FastAPI built-in middleware
- **Session Management:** HTTP-only cookies with CSRF protection

### Development
- **Package Manager (Backend):** pip with setuptools
- **Package Manager (Frontend):** npm
- **Testing:** pytest (backend setup ready)
- **Environment Management:** python-dotenv



## Quick Start

### With Docker Compose (Recommended)
```bash
# Start all services (database, backend, frontend)
docker-compose up

# Services will be available at:
# Frontend: http://localhost:5173
# Backend: http://localhost:8000
```

### Manual Setup

#### Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL 17+

#### Backend Setup
From the repository root:

```bash
cd backend
py -3 -m venv .venv
source "$(cygpath -u '.venv\Scripts\activate')"  # On Windows Git Bash
# or on Windows PowerShell: .\.venv\Scripts\Activate.ps1

pip install -e .
python -m uvicorn app.main:app --reload
```

The backend will be available at `http://localhost:8000`

#### Frontend Setup
In a new terminal:

```bash
cd frontend
npm install
npm run dev
```
## Project Structure

```
MailOrchestra/
├── frontend/              # React + TypeScript + Vite
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   └── services/
│   └── package.json
├── backend/              # FastAPI + SQLAlchemy
│   ├── app/
│   │   ├── api/routes/   # API endpoints
│   │   ├── core/         # Config, security, logging
│   │   ├── db/           # Database setup
│   │   └── integration/  # Google Gmail, OpenAI
│   ├── pyproject.toml
│   └── Dockerfile
├── docker-compose.yml     # Complete dev environment
└── README.md
```