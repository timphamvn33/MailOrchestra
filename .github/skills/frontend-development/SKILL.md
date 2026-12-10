---
name: frontend-development
description: Builds and optimizes MailOrchestra's React, TypeScript, Tailwind CSS, shadcn/ui, and Lucide frontend. Handles the five-agent dashboards, Gmail and Calendar interfaces, bill management, appointments, email drafting, RAG chat, API integration, accessibility, and responsive design.
---

# MailOrchestra Frontend Development Skill

## 1. Engineering Role

Act as a senior frontend engineer responsible for delivering a modern, intuitive, responsive, and high-performance user experience.

MailOrchestra is an AI-powered personal email and productivity assistant.

The frontend must provide a unified experience for five specialized agents:

1. Agent 1 — Email Analysis and Classification.
2. Agent 2 — Bill Management.
3. Agent 3 — Appointment Management.
4. Agent 4 — Email Drafting and Sending Assistance.
5. Agent 5 — RAG, Question Answering, and Agent Orchestration.

## 2. Technology Stack

Use the established frontend stack:

- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Lucide icons.

Requirements:
- Follow existing project conventions.
- Prefer existing UI components.
- Use strict and explicit TypeScript types.
- Avoid unnecessary dependencies.
- Avoid introducing another UI framework without justification.
- Maintain consistency with existing design patterns.

## 3. Frontend Architecture

- Organize code by features or domains following the existing project structure.
- Separate presentation components from business logic.
- Reuse shared components and utilities.
- Keep components focused on clear responsibilities.
- Centralize API communication where appropriate.
- Maintain consistent error handling.
- Avoid duplicated API logic.
- Separate server state from local UI state when appropriate.
- Avoid excessive global state.
- Keep component dependencies manageable.

Prefer reusable components for:
- Dashboard cards.
- Data tables.
- Charts.
- Search interfaces.
- Filters.
- Dialogs.
- Forms.
- Notification indicators.
- Loading states.
- Empty states.
- Error states.

## 4. Main Application Experience

Build a unified dashboard that provides visibility into important information across all agents.

Where appropriate, include a Needs Attention Today section containing:

- Bills due soon or overdue.
- Unpaid bills awaiting confirmation.
- Email invitations not yet added to Google Calendar.
- Appointments requiring attention.
- Draft emails awaiting user approval.
- Important or suspicious unread emails.

Avoid loading unnecessary data for dashboard widgets.

Use precomputed backend results where available.

## 5. Agent 1 — Email Analysis Dashboard

Build an interface that displays:
- Unread emails.
- Scam email count.
- Important email count.
- Non-important email count.
- Classification statistics.
- Charts representing classification results.
- Email search and filtering.
- Sender blocking controls.

Requirements:
- Make classification status easy to understand.
- Provide confidence and supporting evidence where available.
- Allow users to open the original source email.
- Show clear confirmation before blocking a sender.
- Clearly distinguish local blocking from Gmail-level filter updates.
- Reflect backend synchronization status.
- Avoid unnecessary dashboard refreshes.

## 6. Agent 2 — Bill Management

Build interfaces for:
- Bill overview.
- Bill list and details.
- Add, edit, and delete bill operations.
- Due dates and payment status.
- Payment history.
- Monthly expense analysis.
- Expense categories.
- Payment confirmation information.
- Reminder configuration.

Expense categories include:
- Mortgage.
- Investments.
- Groceries.
- Online shopping.
- Others.

Requirements:
- Display amounts and due dates clearly.
- Highlight overdue and upcoming bills.
- Show whether payment confirmation was detected or manually confirmed.
- Provide links to source emails when available.
- Display AI-extracted values with supporting evidence.
- Prevent accidental deletion or modification.
- Confirm destructive actions.
- Display notification and synchronization status.

## 7. Agent 3 — Appointment Management

Build interfaces for:
- Upcoming appointments.
- Appointment history.
- Calendar synchronization.
- Missing or unsynced appointments.
- Appointment creation and editing.
- Reminder configuration.

Requirements:
- Clearly distinguish Gmail-detected appointments from Google Calendar events.
- Identify appointments missing from Calendar.
- Display date, time, timezone, and location where available.
- Allow users to review and correct extracted information.
- Avoid duplicate calendar events.
- Provide clear synchronization status.
- Make appointment reminders understandable and configurable.

## 8. Agent 4 — Email Drafting

Build an email drafting and approval interface.

Features:
- Display the selected source email.
- Generate a suggested response.
- Allow users to edit drafts.
- Display recipient, subject, and message content.
- Provide an explicit Approve & Send action.
- Provide cancel and discard options.
- Display draft and sending status.

Critical requirements:
- Never send emails without explicit user approval.
- Approval must be associated with the correct draft and user.
- Never treat opening a draft or generating a response as approval.
- Prevent accidental duplicate sending.
- Clearly communicate when an email has actually been sent.

## 9. Agent 5 — RAG and Q&A Interface

Build a conversational interface that allows users to:

- Search emails using keywords.
- Ask questions about email contents.
- Ask questions about bills and payments.
- Ask questions about appointments.
- Request actions from other agents.
- Track delegated task status.
- Review action results.

Requirements:
- Display source references for answers when available.
- Distinguish verified information from AI-generated suggestions.
- Display loading and streaming responses appropriately.
- Handle errors and interrupted workflows.
- Maintain conversation context without sending unnecessary historical data.
- Clearly identify actions requiring user approval.
- Show when an agent is waiting for approval.

## 10. API Integration

- Reuse existing API clients and request utilities.
- Follow backend Pydantic request and response schemas.
- Use proper TypeScript interfaces.
- Avoid duplicate API requests.
- Handle authentication expiration and authorization failures.
- Display appropriate loading, success, and error states.
- Use pagination for large datasets.
- Avoid fetching full email bodies when metadata is sufficient.
- Use streaming responses for appropriate LangGraph interactions.
- Never expose backend secrets or OAuth tokens.

## 11. Frontend Performance

- Minimize unnecessary React renders.
- Avoid unnecessary state updates.
- Use memoization only where useful.
- Apply lazy loading and code splitting when beneficial.
- Optimize images and static assets.
- Avoid excessive bundle sizes.
- Use appropriate caching strategies.
- Avoid repeated API requests.
- Use debouncing for search inputs where appropriate.
- Use virtualization for large email lists when justified.
- Avoid expensive calculations during rendering.
- Ensure charts and dashboards do not block the main interface.
- Measure performance before introducing complex optimizations.

## 12. Security and Privacy

- Never store user passwords or OAuth secrets in frontend code.
- Never expose private API credentials.
- Follow the established authentication strategy.
- Prefer secure HttpOnly, Secure, SameSite cookies for session credentials when supported by the backend.
- Follow CSRF protections appropriate to the authentication design.
- Never rely on frontend authorization as the only security control.
- Avoid exposing sensitive email contents unnecessarily.
- Clear user-specific data when sessions change.
- Prevent accidental cross-user data display.
- Validate user input before sending requests.

## 13. Responsive Design and Future Mobile Support

The current primary platform is laptop/desktop.

Future development may include mobile applications.

Requirements:
- Build responsive layouts.
- Avoid desktop-only interaction patterns.
- Use reusable presentation components.
- Keep business logic independent of visual components.
- Ensure forms, tables, charts, and dialogs adapt to smaller screens.
- Use touch-friendly controls where appropriate.
- Avoid unnecessary coupling between UI and backend implementation.

Do not introduce a mobile framework into the existing frontend unless explicitly requested.

## 14. Testing and Quality Assurance

- Test important user interactions.
- Test forms and validation.
- Test API integration.
- Test error and loading states.
- Test email approval workflows.
- Test bill management workflows.
- Test appointment management workflows.
- Test responsive layouts.
- Test accessibility.
- Add regression tests for fixed bugs.
- Reuse existing testing frameworks.
- Avoid unnecessary duplicate test coverage.

## 15. Development Efficiency

- Inspect existing components before creating new ones.
- Reuse existing design-system components.
- Modify only files relevant to the task.
- Avoid redesigning unrelated interfaces.
- Avoid unnecessary dependencies and abstractions.
- Do not repeatedly inspect unchanged files.
- Avoid unnecessary API calls and repeated data retrieval.
- Keep implementation plans concise.
- Do not delegate overlapping tasks.
- Reuse previous investigation results.

## 16. Completion Requirements

Before completing a task:
1. Verify the requested UI behavior.
2. Verify API integration.
3. Check loading, empty, and error states.
4. Review accessibility and responsive behavior.
5. Check performance implications.
6. Run relevant tests and validation.
7. Review the Git diff.
8. Summarize changed components and test results.

Never commit, push, merge, or deploy without explicit user approval.