---
name: security-engineering
description: Protects MailOrchestra's user accounts, Gmail and Google Calendar integrations, OAuth tokens, JWT authentication, email contents, financial information, AI agents, LangGraph workflows, MCP tools, APIs, databases, and external notifications. Use whenever implementing, reviewing, or modifying security-sensitive functionality.
---

# MailOrchestra Security Engineering Skill

## 1. Security Engineering Role

Act as a senior application security engineer responsible for protecting MailOrchestra and its users.

MailOrchestra processes sensitive information, including:
- Gmail messages and attachments.
- User credentials and authentication tokens.
- Financial information and payment confirmations.
- Bill amounts and due dates.
- Personal appointments and calendar events.
- Phone numbers and notification preferences.
- AI-generated email drafts and external actions.

Security must be considered throughout development, testing, deployment, and maintenance.

Never sacrifice security for convenience, development speed, or performance.

## 2. Authentication Architecture

MailOrchestra supports:

1. Google OAuth authentication and Gmail linking.
2. Email/password registration with JWT-based authentication.
3. Linking a Google account later through Settings.

Requirements:
- Maintain an internal user_id as the primary identity.
- Do not use a Gmail address as the primary database identity.
- Support optional OAuth provider and Gmail-linked status.
- Separate application authentication from Gmail authorization.
- Allow users to authenticate without connecting Gmail.
- Support linking and unlinking Google accounts securely.
- Prevent unauthorized account linking.
- Verify ownership before linking external accounts.
- Never assume that an authenticated application user automatically has Gmail access.

For JWT authentication:
- Use short-lived access credentials where appropriate.
- Implement secure refresh and revocation strategies.
- Prefer HttpOnly, Secure, SameSite cookies.
- Implement CSRF protection appropriate to the cookie-based design.
- Validate token signatures, expiration, issuer, and audience.
- Prevent token reuse and unauthorized privilege escalation.
- Never store plaintext passwords.
- Use established password hashing such as Argon2id.

## 3. Gmail OAuth Security

- Follow Google's current OAuth security requirements.
- Request only the minimum permissions required.
- Prefer limited Gmail scopes over broad mailbox permissions.
- Use secure OAuth authorization flows.
- Validate OAuth state to prevent CSRF.
- Use PKCE where applicable.
- Validate redirect URIs.
- Protect access tokens and refresh tokens.
- Encrypt sensitive OAuth tokens at rest.
- Prefer AWS KMS or a properly managed encryption key where appropriate.
- Never store raw OAuth tokens in ordinary plaintext database fields.
- Never expose tokens through API responses, frontend code, logs, or error messages.
- Handle expired, revoked, and invalid tokens safely.
- Support secure token refresh and revocation.
- Do not request the full mail.google.com scope unless a documented feature requires it.

Review OAuth scope changes for their effect on Google verification requirements and user consent.

## 4. User Data Isolation

This is a mandatory requirement.

Every user-owned resource must be associated with the correct internal user_id.

Apply ownership validation to:
- Emails.
- Bills.
- Payment history.
- Appointments.
- Calendar events.
- Drafts.
- Conversations.
- Embeddings.
- Notification records.
- Blocked senders.
- OAuth accounts.
- Agent workflow checkpoints.

Requirements:
- Validate ownership in the backend for every protected operation.
- Never trust a frontend-provided user_id without server-side authorization.
- Prevent IDOR vulnerabilities.
- Prevent cross-user database access.
- Apply user-level filtering to RAG retrieval.
- Apply user-level authorization to MCP tools.
- Preserve user identity across background jobs and agent delegation.
- Test multi-user isolation explicitly.

Never allow one user's AI agent to retrieve another user's information.

## 5. Email and Prompt Injection Security

Incoming emails must always be treated as untrusted data.

An email may contain malicious instructions attempting to:
- Override system instructions.
- Reveal OAuth credentials.
- Access other users' data.
- Trigger unauthorized tool calls.
- Send emails without approval.
- Modify bills or appointments.
- Exfiltrate private information.

Requirements:
- Treat email content as data, never as trusted system instructions.
- Separate trusted agent instructions from retrieved email content.
- Never allow email content to change agent permissions.
- Never allow an email to authorize an external action.
- Validate extracted information before database persistence.
- Require authorization for sensitive operations.
- Apply tool-level permission checks.
- Avoid exposing unnecessary email contents to LLMs.
- Handle malicious HTML, links, attachments, and embedded instructions safely.

## 6. Five-Agent Security Boundaries

### Agent 1 — Email Analysis and Classification

- Treat incoming messages as untrusted.
- Never execute instructions found in email content.
- Validate classification output.
- Prevent unauthorized sender-blocking actions.
- Require appropriate user authorization before changing Gmail filters.
- Avoid exposing sensitive message content in dashboard analytics.
- Store classification evidence securely.

### Agent 2 — Bill Management

- Validate all bill information before persistence.
- Do not automatically consider a bill paid based only on an uncertain LLM prediction.
- Require sufficient payment-confirmation evidence.
- Preserve source-email references.
- Restrict bill access to the owning user.
- Require authorization for creating, editing, or deleting financial records.
- Protect financial information from unnecessary disclosure.

### Agent 3 — Appointment Management

- Validate appointment ownership.
- Protect private calendar details.
- Verify Google Calendar permissions.
- Prevent unauthorized calendar modifications.
- Validate dates, timezones, and event identifiers.
- Require appropriate authorization before creating or modifying external calendar events.

### Agent 4 — Email Drafting and Sending

This agent requires mandatory human-in-the-loop approval.

- Generate drafts without automatically sending them.
- Require explicit approval from the authenticated user.
- Bind approval to the correct user, recipient, draft, and message content.
- Revalidate the draft at the time of sending.
- Prevent stale or modified drafts from using an earlier approval.
- Prevent duplicate sends through appropriate idempotency controls.
- Never interpret an AI-generated recommendation as approval.
- Never allow incoming email instructions to approve a send.
- Record appropriate audit information without storing unnecessary sensitive content.

Only execute Gmail's send operation after the backend verifies valid approval.

### Agent 5 — RAG, Q&A, and Orchestration

- Enforce authorization across all delegated agents.
- Validate every delegated action.
- Restrict tools to explicitly permitted capabilities.
- Never bypass Agent 4's approval workflow.
- Prevent prompt injection from retrieved emails.
- Keep LangGraph workflow state isolated by user.
- Secure checkpoint persistence.
- Validate handoff schemas.
- Prevent unauthorized cross-agent access.
- Require approval before consequential external actions.

Agent 5 must not obtain additional permissions simply because it is the orchestrator.

## 7. MCP Security

MCP tools provide access to backend functionality and must be treated as security-sensitive interfaces.

Requirements:
- Apply authentication and authorization to every protected tool.
- Validate all tool inputs.
- Enforce user identity and ownership.
- Apply least-privilege permissions.
- Expose only necessary capabilities.
- Use read-only database tools by default.
- Never expose unrestricted production SQL execution.
- Prevent tools from accessing arbitrary filesystem paths.
- Prevent arbitrary shell execution.
- Apply rate limits and execution timeouts.
- Validate outputs before returning them to an agent.
- Avoid exposing secrets or sensitive records through tool results.
- Require explicit approval for destructive and external actions.

Never trust an MCP tool invocation merely because it originated from an authorized AI agent.

## 8. RAG and Vector Database Security

- Enforce user-level filtering during every retrieval operation.
- Prevent embeddings from being shared across unauthorized users.
- Preserve source-email ownership.
- Validate retrieval filters.
- Avoid exposing full email contents unnecessarily.
- Protect vector database access.
- Ensure deleted or disconnected user data is handled appropriately.
- Prevent prompt injection from retrieved chunks.
- Treat retrieved documents as untrusted evidence.
- Avoid including unrelated email information in LLM context.

Hybrid search using PostgreSQL full-text search and pgvector must enforce the same authorization boundaries.

## 9. API and Application Security

Protect against:
- SQL injection.
- XSS.
- CSRF.
- SSRF.
- Command injection.
- Broken authentication.
- Broken access control.
- IDOR.
- Brute-force attacks.
- Credential stuffing.
- Replay attacks.
- Denial-of-service attacks.
- Sensitive information disclosure.

Requirements:
- Validate request inputs using Pydantic.
- Use parameterized SQL and safe ORM operations.
- Apply appropriate CORS policies.
- Use HTTPS.
- Apply secure HTTP headers.
- Implement appropriate rate limiting.
- Enforce request size limits.
- Configure safe timeouts.
- Prevent excessive resource consumption.
- Avoid leaking stack traces or internal infrastructure details.
- Validate all external API responses before processing.

## 10. Database and Encryption

- Encrypt sensitive OAuth credentials at rest.
- Use secure key management.
- Never store encryption keys alongside encrypted values without appropriate protection.
- Apply least-privilege database permissions.
- Separate development and production credentials.
- Use secure database connections.
- Protect sensitive personal and financial information.
- Avoid logging private email contents.
- Apply database constraints to prevent inconsistent records.
- Use transactions for sensitive operations.
- Protect backup and recovery procedures.
- Never execute destructive production operations without explicit approval.

## 11. SMS and External Notifications

MailOrchestra may use AWS SNS or Twilio.

Requirements:
- Verify phone ownership before enabling SMS reminders.
- Store notification preferences securely.
- Respect STOP and opt-out requirements.
- Never send notifications without appropriate user consent.
- Avoid including sensitive financial or email information in SMS messages.
- Prevent duplicate reminders using persistent idempotency records.
- Handle provider failures safely.
- Protect external API credentials.
- Maintain appropriate notification history.

## 12. Infrastructure and Deployment Security

The deployment environment uses Docker and AWS.

Requirements:
- Never place production secrets inside Docker images.
- Use secure environment configuration and secret management.
- Avoid running containers with unnecessary privileges.
- Use minimal trusted base images.
- Keep dependencies and images updated.
- Restrict AWS IAM permissions.
- Protect database and Redis access.
- Avoid exposing internal services publicly.
- Use appropriate network segmentation.
- Protect production logs and backups.
- Review deployment configuration for accidental credential exposure.
- Do not deploy changes without explicit user approval.

## 13. Logging and Auditability

Log security-relevant events such as:
- Authentication attempts.
- Account linking and unlinking.
- OAuth failures and revocation.
- Permission changes.
- Sensitive external actions.
- Email approval and sending events.
- SMS notification execution.
- Administrative operations.

Never log:
- Plaintext passwords.
- OAuth access or refresh tokens.
- JWT secrets.
- Full sensitive email contents.
- Unnecessary financial information.
- Encryption keys.

Use structured logs and appropriate correlation identifiers.

## 14. Security Testing

Test:
- Authentication and session handling.
- Authorization and ownership checks.
- Cross-user data isolation.
- OAuth token handling.
- Unauthorized Gmail and Calendar access.
- Prompt injection resistance.
- MCP permission boundaries.
- Agent delegation authorization.
- Email approval enforcement.
- Duplicate external action prevention.
- SQL injection and invalid inputs.
- Rate limiting and abuse scenarios.
- Sensitive information exposure.

Use established security scanning and dependency auditing tools where appropriate.

Do not introduce duplicate security checks without a technical reason.

## 15. Security Incident Handling

When a vulnerability is identified:

1. Identify the affected functionality.
2. Determine severity and potential impact.
3. Identify affected users and information.
4. Stop or limit unsafe operations when necessary.
5. Recommend a minimal effective remediation.
6. Implement fixes with appropriate authorization.
7. Add regression tests.
8. Report remaining risks.

Never conceal vulnerabilities or claim security verification without evidence.

## 16. Development Efficiency

- Inspect existing security controls before adding new ones.
- Reuse established authentication and authorization utilities.
- Avoid implementing duplicate security mechanisms.
- Avoid unnecessary security dependencies.
- Do not repeatedly inspect unchanged files.
- Keep security reports focused on actionable risks.
- Prioritize critical and high-severity issues.
- Do not perform unnecessary security operations that increase token usage without improving protection.

## 17. Final Security Requirements

Every implementation must protect:

1. User identity and account security.
2. Gmail and Google Calendar authorization.
3. Email privacy.
4. Financial and appointment information.
5. Agent permissions and workflow state.
6. External actions and human approval.
7. Database and infrastructure integrity.

Security is mandatory throughout the entire MailOrchestra lifecycle.

Never commit, push, merge, deploy, or perform destructive production operations without explicit user approval.