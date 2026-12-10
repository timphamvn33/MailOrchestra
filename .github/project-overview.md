# MailOrchestra AI

An event-driven, multi-agent personal assistant that connects to Gmail and Google Calendar to triage emails, track and remind you of bills, manage appointments, draft replies with human-in-the-loop approval, and answer questions across your inbox using hybrid RAG.

---

## Table of Contents
- [Core Features & Multi-Agent System](#core-features--multi-agent-system)
- [Tech Stack](#tech-stack)
- [System Architecture & Data Flow](#system-architecture--data-flow)
- [Critical Technical & Domain Refinements](#critical-technical--domain-refinements)
- [Database Schema](#database-schema)
- [Security & OAuth Hardening](#security--oauth-hardening)
- [UX & Frontend Highlights](#ux--frontend-highlights)
- [Phased Build Roadmap](#phased-build-roadmap)

---

## Core Features & Multi-Agent System

Users interact with the application via a responsive React web dashboard (built with future mobile expansion in mind).

### Agent 1: Email Analysis & Categorization
* **Unread Inbox Triage:** Fetches and classifies unread Gmail messages into **Scam**, **Important**, and **Non-Important**.
* **Analytics Dashboard:** Displays live counts and interactive visual graphs breaking down inbox categories.
* **Sender Blocking:** Allows users to block senders/scammers directly from the dashboard, syncing blocks with Gmail filters.

### Agent 2: Bill Management & Spend Tracking
* **Automated Bill & Payment Detection:** Scans Gmail for bill statements and automatically checks for payment confirmation emails from banks, vendors, or subscriptions.
* **Smart Escalating Reminders (SMS & Email):**
  * **2 days before due date:** 1 reminder per day
  * **1 day before & due date:** 2 reminders per day
  * **30 minutes before due date:** Final urgent alert if no payment confirmation has been detected
* **Bill CRUD & History:** Add, edit, or delete bills (including vendor URL/name and due date) and view full payment history.
* **Monthly Spend Analytics:** Categorizes and tracks monthly expenses across **Mortgage**, **Investments**, **Groceries**, **Online Shopping**, and **Others**.
* **Bill Q&A:** Answers natural-language questions regarding payment statuses, amounts, and upcoming due dates.

### Agent 3: Appointment & Calendar Management
* **Unified Schedule View:** Aggregates appointments extracted from emails alongside existing Google Calendar events.
* **Automated SMS Reminders:** Sends SMS reminders **1 to 2 days** prior to scheduled appointments.
* **Missing Appointment Detection:** Identifies meeting invites/dates in emails that are missing from Google Calendar, as well as missed past appointments.
* **Appointment Creation:** Allows users to schedule and push new appointments directly to Google Calendar.

### Agent 4: Email Drafting Helper (Human-in-the-Loop)
* **Context-Aware Drafting:** Generates draft replies for selected emails.
* **Mandatory User Approval:** Pauses execution prior to sending so the user can review, edit, and explicitly approve outbound emails.

### Agent 5: RAG Q&A & Central Orchestrator
* **Hybrid Inbox Search:** Uses Retrieval-Augmented Generation (RAG) to search email titles and bodies by keyword or semantic meaning.
* **Cross-Agent Delegation:** Routes user requests to specialized agents via structured tool/handoff contracts:
  * Delegates billing queries/actions to **Agent 2**
  * Delegates scheduling queries/actions to **Agent 3**
  * Delegates email drafting to **Agent 4** (enforcing user approval before sending)

### Settings & Authentication
* **Flexible Auth with Fallback:** Supports Google OAuth login as well as Email/Password + JWT authentication. Accounts are keyed by an internal `user_id` with optional `oauth_provider` and `gmail_linked` states so non-OAuth users can link Gmail later in Settings.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS, Lucide Icons, shadcn/ui |
| **Backend** | Python, FastAPI, Pydantic |
| **AI & Orchestration** | LangGraph, Custom Agent Harness, OpenAI API |
| **Database & RAG** | PostgreSQL, `pgvector`, Full-Text Search (`tsvector`), Embeddings |
| **Background Workers** | Redis, Celery, Celery Beat |
| **Integrations** | Gmail API, Google Calendar API, Model Context Protocol (MCP), AWS SNS / Twilio |
| **Deployment** | Docker, AWS |

---

## System Architecture & Data Flow

Rather than making the frontend wait on live Gmail API calls or running all 5 agents synchronously on every page load, ingestion is decoupled from agent execution:

```text
[Gmail / PubSub] ──▶ [Celery Ingestion Worker] ──▶ [PostgreSQL + pgvector]
                              │
                              ▼
                  [Agent 1: Classifier]
                     ├── Billing Intent   ──▶ [Agent 2: Bills]
                     └── Schedule Intent  ──▶ [Agent 3: Appointments]

[React Frontend] ◀──(FastAPI SSE Stream)──▶ [Agent 5 (RAG/Router) & Agent 4 (Drafting)]
```

1. **Ingestion Pipeline (Celery + Redis):**
   * Uses Gmail push notifications (`users.watch` via Google Cloud Pub/Sub) with a Celery Beat fallback every 5–10 minutes to fetch new `historyId` deltas without re-fetching the entire inbox.
   * Stores normalized email metadata, clean bodies, and thread IDs in PostgreSQL and enqueues vector embedding generation into `pgvector`.
2. **Event-Driven Triage (LangGraph):**
   * Triggers **Agent 1** automatically on new unread emails via Celery workers.
   * Routes only emails classified with billing or scheduling intent to **Agent 2** and **Agent 3**, cutting LLM token costs by 60–80% and keeping dashboard loads sub-second.
3. **Interactive / On-Demand Agents:**
   * **Agent 4** (Drafting) and **Agent 5** (RAG + Orchestrator) run on-demand via FastAPI Server-Sent Events (SSE) endpoints to stream tokens and tool progress in real time.

---

## Critical Technical & Domain Refinements

### 1. Defining "Missing Bills" & "Missing Appointments"
* **Missing Bills (Recurring Anomaly Detection):** Tracks recurring vendors (e.g., electric, internet, rent) by `vendor_name` and expected monthly cadence. Flags a bill as `missing` if an expected billing window passes without a statement, and `unpaid` if past `due_date` without a payment confirmation email or manual "Mark Paid" toggle.
* **Missing / Unsynced Appointments:** Flags emails containing date/time/meeting intent that do not yet have a corresponding event in Google Calendar (`missing_from_calendar`), as well as past appointments with no follow-up/attendance confirmation (`missed`).

### 2. Sender Blocking & Gmail Sync
Blocking a sender executes two actions:
1. Inserts the sender address/domain into the local `blocked_senders` table to hide messages immediately in the UI.
2. Calls the Gmail API (`users.settings.filters.create`) to auto-archive or trash future incoming messages at the Gmail level.

### 3. Idempotent SMS Reminders & Compliance
* **Deduplication:** Celery Beat checks and inserts into a `notification_logs` table with a unique constraint on `(entity_type, entity_id, reminder_offset)` (e.g., `('bill', 42, '2_days_before')`) before dispatching via AWS SNS or Twilio so task retries never send duplicate texts.
* **Compliance:** Requires phone number OTP verification in Settings prior to enabling SMS alerts and handles `STOP` opt-out requests.

### 4. Hybrid Search RAG (`pgvector` + `tsvector`)
* **Hybrid Retrieval:** Combines `pgvector` cosine similarity with PostgreSQL full-text search (`tsvector` + GIN index) using Reciprocal Rank Fusion (RRF), alongside metadata filters (`sender`, `date_range`, `category`), ensuring exact invoice numbers and vendor names are retrieved accurately.
* **Clean Chunking:** Strips HTML boilerplate, tracking pixels, and long quoted reply chains prior to embedding.

### 5. LangGraph Checkpointing & MCP
* **Human-in-the-Loop (`interrupt()`):** Uses `AsyncPostgresSaver` in LangGraph. When Agent 5 delegates to Agent 4 to draft an email, LangGraph calls `interrupt()` right before the `send_email` tool, persists thread state in Postgres, and returns a structured `DraftApprovalCard` to React. Clicking **Approve & Send** resumes the graph thread.
* **Model Context Protocol (MCP):** Exposes internal Postgres queries (bills, appointments, blocked senders) and Gmail/Calendar wrappers as typed MCP tools shared across Agent 5 and the custom agent harness.

---

## Database Schema

```sql
-- Users & Auth
users (
    id UUID PRIMARY KEY,
    email VARCHAR UNIQUE NOT NULL,
    password_hash VARCHAR,
    phone_number VARCHAR,
    phone_verified BOOLEAN DEFAULT FALSE,
    address TEXT,
    created_at TIMESTAMP
);

oauth_accounts (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    provider VARCHAR, -- e.g., 'google'
    encrypted_access_token TEXT,
    encrypted_refresh_token TEXT,
    history_id VARCHAR,
    expires_at TIMESTAMP
);

-- Emails & Hybrid RAG
emails (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    gmail_message_id VARCHAR UNIQUE,
    thread_id VARCHAR,
    sender VARCHAR,
    subject TEXT,
    body_clean TEXT,
    category VARCHAR, -- 'scam', 'important', 'non_important'
    scam_score FLOAT,
    is_read BOOLEAN,
    received_at TIMESTAMP
);

email_embeddings (
    id UUID PRIMARY KEY,
    email_id UUID REFERENCES emails(id),
    chunk_text TEXT,
    embedding VECTOR(1536),
    search_tsv TSVECTOR
);

-- Bills & Appointments
bills (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    email_id UUID REFERENCES emails(id),
    vendor VARCHAR,
    bill_type VARCHAR, -- 'mortgage', 'investment', 'groceries', 'online_shopping', 'others'
    amount DECIMAL(10, 2),
    due_date TIMESTAMP,
    status VARCHAR, -- 'unpaid', 'paid', 'missing'
    reminder_days INT[]
);

appointments (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    email_id UUID REFERENCES emails(id),
    gcal_event_id VARCHAR,
