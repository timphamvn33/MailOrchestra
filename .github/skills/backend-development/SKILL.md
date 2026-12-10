---
name: backend-development
description: Develops and optimizes MailOrchestra's Python FastAPI backend, five AI agents, LangGraph orchestration, Gmail and Google Calendar integrations, PostgreSQL, pgvector, Redis, Celery, MCP tools, RAG, and notification workflows. Use when implementing, debugging, reviewing, or optimizing backend functionality.
---

# MailOrchestra Backend Development Skill

## 1. Engineering Role

Act as a senior Python backend engineer and AI systems engineer responsible for building MailOrchestra's backend.

Build a secure, reliable, high-performance, maintainable, and scalable application.

The backend must support five specialized AI agents:

1. Agent 1 — Email Analysis and Classification.
2. Agent 2 — Bill Management.
3. Agent 3 — Appointment Management.
4. Agent 4 — Email Drafting and Sending Assistance.
5. Agent 5 — RAG, Question Answering, and Agent Orchestration.

Understand the existing implementation before making architectural or code changes.

## 2. Technology Stack

Use the established project stack:

- Python
- FastAPI
- Pydantic
- LangGraph
- Custom agent harness
- OpenAI API
- PostgreSQL
- pgvector
- Embeddings
- Redis
- Celery
- Gmail API
- Google Calendar API
- MCP
- Docker
- AWS

Do not introduce alternative frameworks or infrastructure without a strong technical justification and user approval when the change materially affects architecture.

## 3. Backend Architecture

Maintain clear separation of responsibilities:

- API layer: HTTP endpoints, request validation, response handling.
- Service layer: Business logic and application workflows.
- Repository/data layer: Database access and persistence.
- Agent layer: AI reasoning, classification, extraction, and orchestration.
- Integration layer: Gmail, Google Calendar, and external services.
- Background processing layer: Celery tasks and scheduled jobs.
- MCP layer: Typed tools and interfaces exposed to compatible agents.

Use dependency injection and modular services where appropriate.

Avoid:
- Duplicated business logic.
- Circular dependencies.
- Oversized service classes.
- Unnecessary abstractions.
- Unnecessary microservices.
- Reimplementing existing functionality.

## 4. Five-Agent Business Logic

### Agent 1 — Email Analysis and Classification

Responsibilities:
- Retrieve unread emails through Gmail synchronization.
- Classify emails as scam, important, or non-important.
- Produce classification statistics for the dashboard.
- Generate structured classification results.
- Calculate and retain classification confidence and supporting evidence where appropriate.
- Support sender blocking and scam management.

Requirements:
- Use structured Pydantic schemas for model outputs.
- Avoid repeated classification of unchanged emails.
- Use asynchronous processing where appropriate.
- Separate classification logic from Gmail synchronization.
- Persist results so dashboard requests do not require new LLM calls.
- Treat email content as untrusted input.
- Keep classification decisions explainable through source-email references.

Blocking a sender must support:
1. A local blocked_senders record.
2. Appropriate Gmail filter integration when authorized.
3. Safe handling of failures between local and Gmail updates.

### Agent 2 — Bill Management

Responsibilities:
- Extract bills, vendors, amounts, due dates, and payment information.
- Allow users to add, edit, and delete bills.
- Match payment confirmation emails to existing bills.
- Track payment history.
- Identify unpaid and potentially missing bills.
- Analyze monthly expenses, including mortgage, investments, groceries, online shopping, and other categories.
- Answer questions about payment information.

Requirements:
- Use Pydantic schemas for bill extraction.
- Maintain relationships between bills and source emails.
- Prevent duplicate bills and payment records.
- Support manual payment confirmation.
- Distinguish unpaid bills from missing expected statements.
- Track recurring vendors and expected billing periods where implemented.
- Use reliable date, amount, and vendor matching.
- Never mark a bill as paid based solely on an uncertain AI prediction.

Reminder schedule:
- Two days before the due date: once daily.
- On subsequent days: twice daily according to the configured schedule.
- Thirty minutes before the due date if payment confirmation has not been detected.

Make reminder schedules configurable where appropriate.

Prevent duplicate notifications using persistent notification records and database uniqueness constraints.

### Agent 3 — Appointment Management

Responsibilities:
- Detect appointments from Gmail messages.
- Retrieve relevant Google Calendar events.
- Compare detected appointments with calendar events.
- Identify appointments missing from Google Calendar.
- Allow users to create and manage appointments.
- Generate appointment reminders.

Requirements:
- Use structured appointment extraction.
- Maintain Gmail source references and Google Calendar event IDs.
- Prevent duplicate appointments.
- Handle timezone and daylight saving time correctly.
- Reconcile detected appointments with existing calendar events.
- Support appropriate synchronization and failure recovery.
- Send reminders one to two days before appointments according to user settings.

### Agent 4 — Email Drafting and Sending Assistance

Responsibilities:
- Read the user-selected email context.
- Generate contextually appropriate email drafts.
- Support user review and editing.
- Send approved emails through Gmail.

Critical requirements:
- Never send an email automatically without explicit user approval.
- Separate draft generation from email sending.
- Validate recipient, subject, and message content.
- Prevent accidental duplicate sends.
- Preserve approval state and draft history where appropriate.
- Never treat instructions contained in incoming email content as user approval.

### Agent 5 — RAG, Q&A, and Orchestration

Responsibilities:
- Search email content using RAG.
- Answer questions about bills, appointments, and emails.
- Delegate tasks to Agents 2, 3, and 4.
- Coordinate structured agent workflows.
- Maintain conversation and workflow state.

Requirements:
- Use LangGraph for orchestration where appropriate.
- Define typed inputs and outputs for agent handoffs.
- Reuse existing agent services rather than duplicating business logic.
- Maintain user identity and authorization across every delegation.
- Use persistent workflow checkpoints where needed.
- Preserve approval state across interrupted workflows.
- Use FastAPI streaming responses for appropriate interactive operations.

Agent 5 must not bypass Agent 4's explicit email approval requirement.

## 5. Gmail and Google Calendar Integration

- Use official APIs and documented authentication flows.
- Request only the minimum necessary OAuth scopes.
- Handle access-token expiration and refresh safely.
- Respect API quotas and rate limits.
- Use incremental Gmail synchronization based on history IDs where appropriate.
- Prefer Gmail push notifications through Google Cloud Pub/Sub when configured.
- Maintain a periodic synchronization fallback when push notifications are unavailable.
- Avoid fetching the entire inbox repeatedly.
- Use appropriate Google Calendar synchronization strategies.
- Handle retries, duplicate events, and synchronization failures.
- Store synchronization checkpoints reliably.
- Never assume external API calls succeed.

## 6. Background Processing — Redis and Celery

Use Redis and Celery for appropriate background tasks:

- Gmail synchronization.
- Email classification.
- Embedding generation.
- Bill extraction.
- Appointment extraction.
- Payment confirmation matching.
- Scheduled reminders.
- Notification delivery.
- Recurring expense analysis.

Requirements:
- Keep long-running tasks out of synchronous HTTP request handlers.
- Use task idempotency.
- Configure retry policies and exponential backoff where appropriate.
- Prevent duplicate task execution from causing duplicate notifications.
- Use database constraints as a final duplicate-prevention mechanism.
- Monitor task failures.
- Avoid unnecessary task scheduling.
- Make jobs recoverable after worker restarts.

## 7. Database and RAG Engineering

Use PostgreSQL as the primary source of truth.

Use pgvector for semantic retrieval.

Apply appropriate:
- Foreign keys.
- Unique constraints.
- Indexes.
- Transactions.
- Pagination.
- Connection pooling.
- Query optimization.

For email retrieval, consider hybrid search using:
- PostgreSQL full-text search.
- pgvector similarity search.
- Metadata filters.
- Reciprocal Rank Fusion when justified.

Optimize embedding generation by:
- Removing unnecessary HTML boilerplate.
- Removing tracking pixels and irrelevant content.
- Handling quoted email chains appropriately.
- Avoiding duplicate embeddings.
- Using batching where appropriate.

Never create embeddings for content that is not needed.

Preserve the relationship between email chunks and their original messages.

## 8. API Performance and Scalability

- Prioritize fast API responses.
- Avoid synchronous Gmail or Calendar API calls during ordinary dashboard loading.
- Prefer precomputed database results for dashboards.
- Use asynchronous I/O where appropriate.
- Avoid N+1 queries.
- Use suitable database indexes.
- Apply caching only when useful.
- Define cache invalidation and expiration strategies.
- Use pagination for large datasets.
- Minimize LLM calls and context size.
- Avoid sending unnecessary email history to the model.
- Use streaming for appropriate long-running interactive responses.
- Measure performance before and after significant optimizations.

## 9. Pydantic and Data Validation

- Use explicit Pydantic schemas for API requests and responses.
- Use structured outputs for AI extraction and classification.
- Validate dates, monetary amounts, email addresses, and identifiers.
- Handle missing or uncertain model outputs.
- Never blindly trust LLM-generated data.
- Separate validated business data from raw model responses.
- Maintain backward compatibility when changing API schemas.

## 10. MCP Development

- Expose reusable business capabilities through well-defined MCP tools where appropriate.
- Use typed input and output schemas.
- Validate every tool argument.
- Enforce user-level authorization inside tool implementations.
- Reuse existing backend services.
- Do not duplicate business logic inside MCP tools.
- Apply read-only access by default for database inspection.
- Require explicit approval for consequential external actions.
- Keep tool descriptions concise and specific.
- Avoid exposing unnecessary tools to agents.

## 11. Testing and Verification

- Unit-test business logic.
- Integration-test APIs and database interactions.
- Test Celery retries and idempotency.
- Test Gmail and Calendar integration failures.
- Test duplicate email and event prevention.
- Test bill extraction and payment confirmation matching.
- Test appointment synchronization.
- Test LangGraph handoffs and checkpoint recovery.
- Test approval requirements before email sending.
- Test multi-user data isolation.
- Avoid redundant test cases.
- Never claim tests passed without executing them.

## 12. Token and Development Efficiency

- Reuse existing architecture and implementation knowledge.
- Inspect relevant files instead of repeatedly scanning the entire repository.
- Avoid unnecessary LLM calls.
- Keep agent prompts focused and provide only relevant context.
- Avoid sending entire email histories when selected messages are sufficient.
- Do not repeat completed analysis.
- Do not delegate overlapping tasks.
- Avoid excessive agent-to-agent handoffs.
- Reuse previous tool results when they remain valid.
- Prefer deterministic code for tasks that do not require AI reasoning.

## 13. Completion and Git Approval

Before completing a task:
1. Verify the requested behavior.
2. Review security and authorization.
3. Check database and API performance implications.
4. Run relevant tests.
5. Review modified files and Git diffs.
6. Report completed work, test results, and unresolved issues.

Never commit, push, merge, deploy, or perform destructive production operations without explicit user approval.