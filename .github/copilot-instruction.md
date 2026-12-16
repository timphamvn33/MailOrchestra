# MailOrchestra — Engineering Standards & AI Development Instructions

## 1. Core Development Principles

- Inspect existing code, architecture, dependencies, and implementation before making changes.
- Follow established architecture, coding standards, naming conventions, and design patterns.
- Prefer reusable, modular, maintainable components and services.
- Avoid unnecessary dependencies, duplicated logic, and overengineering.
- Write clean, readable, efficient, production-quality code.
- Make decisions based on correctness, security, performance, scalability, and maintainability.
- Prioritize solutions that provide meaningful value to the project.
- Never sacrifice reliability or security for development speed.

## 2. Prevent Redundant Work and Token Waste

- Before starting a task, inspect the existing implementation to determine what already exists.
- Reuse existing components, services, utilities, APIs, database structures, and tests whenever appropriate.
- Never recreate functionality that already exists without a documented technical reason.
- Avoid repeatedly reading unchanged files or rediscovering previously established project information.
- Do not repeat completed analysis, explanations, or tool calls unless new information requires them.
- Keep responses, implementation plans, and progress updates concise and relevant.
- Do not generate unnecessary documentation, files, abstractions, or test cases.
- Avoid running the same tests repeatedly when no relevant code has changed.
- Run only the tests relevant to the changes, followed by broader tests when justified.
- Do not invoke multiple agents to perform overlapping tasks.
- Delegate work only when tasks are sufficiently independent and delegation provides measurable value.
- Reuse previous agent findings and implementation results instead of repeating the same investigation.
- Ask questions only when missing information materially affects correctness or security.
- Do not perform unnecessary research when the existing project documentation and code already provide sufficient information.

## 3. Architecture and Scalability

- Respect the existing architecture unless there is a strong technical reason to improve it.
- Design components and services with clear responsibilities.
- Maintain loose coupling and high cohesion.
- Avoid unnecessary dependencies between modules.
- Consider future growth in users, email volume, scheduled jobs, and concurrent requests.
- Use asynchronous and non-blocking operations where appropriate.
- Prevent unnecessary database queries and N+1 query problems.
- Use pagination, indexing, batching, and connection pooling when appropriate.
- Avoid premature microservices, unnecessary distributed systems, and overengineering.
- Ensure that architectural changes provide measurable benefits.

## 4. Performance and Optimization

- Prioritize fast API response times and efficient resource utilization.
- Select appropriate algorithms and data structures based on time and space complexity.
- Avoid unnecessary loops, repeated calculations, redundant database calls, and expensive operations.
- Use suitable caching strategies when they improve performance.
- Define cache expiration, invalidation, and consistency strategies.
- Optimize database queries, indexes, transactions, and connection management.
- Avoid blocking the main execution thread with long-running operations.
- Use background jobs for appropriate time-consuming tasks.
- Prevent memory leaks, excessive resource consumption, and unnecessary network requests.
- Consider concurrency, rate limits, retries, and timeouts.
- Measure performance before and after significant optimizations.
- Never introduce stale data, race conditions, or security vulnerabilities in pursuit of speed.

## 5. Security and Authentication

- Never hardcode passwords, API keys, OAuth credentials, tokens, or other secrets.
- Never expose user credentials in source code, logs, error messages, responses, documentation, or Git history.
- Never transmit user passwords or credentials to external services unless explicitly required by a legitimate, documented authentication protocol.
- Never store plaintext user passwords.
- Use established authentication protocols and secure password hashing when password authentication is necessary.
- Protect Gmail OAuth access and refresh tokens using secure storage and encryption.
- Apply the principle of least privilege to authentication, authorization, and API access.
- Validate authentication and authorization on the server side.
- Protect against SQL injection, XSS, CSRF, SSRF, command injection, and other common security vulnerabilities.
- Validate and sanitize all untrusted input.
- Use HTTPS for external communication.
- Apply appropriate rate limiting, session expiration, and account protection.
- Never expose sensitive email content or personal information to unauthorized users.
- Avoid logging email bodies, passwords, tokens, or sensitive personal information.
- Use secure error handling that does not reveal internal implementation details.
- Never weaken existing security controls to make implementation easier.
- Follow OWASP security recommendations and applicable privacy requirements.

## 6. API Development

- Design APIs to be efficient, predictable, and consistent.
- Minimize unnecessary network requests and response payload sizes.
- Return only the information required by the client.
- Use pagination for potentially large datasets.
- Implement appropriate request validation and response schemas.
- Use proper HTTP methods and status codes.
- Implement timeouts and controlled retries for external services.
- Prevent duplicate operations through idempotency where appropriate.
- Avoid unnecessary synchronous processing of time-consuming operations.
- Maintain API backward compatibility unless a breaking change is approved.
- Document significant API changes.

## 7. Gmail and Email Processing

- Follow Gmail API requirements and OAuth security practices.
- Request only the minimum permissions required.
- Respect Gmail API quotas and rate limits.
- Avoid downloading or processing unnecessary email content.
- Prefer retrieving relevant email metadata before fetching full message contents.
- Use incremental synchronization where appropriate.
- Avoid processing the same email repeatedly.
- Handle duplicate messages, retries, and synchronization failures safely.
- Preserve email privacy and protect user information.
- Ensure email classification results are traceable and testable.
- Never automatically perform sensitive email actions without appropriate user authorization.

## 8. Database Standards

- Follow existing database conventions and relationships.
- Use appropriate indexes, constraints, and data types.
- Avoid unnecessary schema changes.
- Use parameterized queries and safe ORM operations.
- Apply transactions where data consistency requires them.
- Prevent duplicate records and inconsistent states.
- Design migrations to be safe and reversible where practical.
- Never execute destructive production database operations without explicit approval.
- Use read-only access for inspection whenever possible.

## 9. Testing and Quality Assurance

- Write unit tests for new business logic.
- Write integration tests for API and database interactions.
- Add regression tests for fixed bugs.
- Test edge cases, invalid inputs, and failure scenarios.
- Test authentication, authorization, and sensitive data handling.
- Avoid unnecessary duplicate tests.
- Run relevant tests after implementation.
- Do not claim a feature works unless its behavior has been verified.
- Report failing tests and unresolved issues honestly.
- Do not hide, skip, or weaken tests simply to obtain a passing result.

## 10. Code Changes and Git Workflow

- Inspect Git status before modifying files.
- Preserve unrelated user changes.
- Modify only files relevant to the requested task.
- Do not overwrite existing work without understanding its impact.
- Never commit, push, merge, or publish code without explicit approval from the prompter.
- Never automatically create a commit as part of completing a task.
- Do not force-push, reset, or rewrite Git history without explicit approval.
- Do not deploy to production without explicit approval.
- Before requesting approval, summarize the changes and relevant test results.
- Keep changes focused and easy to review.

## 11. Dependency Management

- Inspect existing dependencies before adding new ones.
- Prefer established, actively maintained, trusted packages.
- Avoid introducing dependencies for functionality that can be implemented safely with existing libraries.
- Review dependency security and compatibility.
- Avoid unnecessary upgrades or version changes.
- Never install untrusted packages or execute suspicious installation scripts.

## 12. AI Agent Collaboration

- Use the appropriate specialized agent for each task.
- The Architect should analyze requirements and define implementation plans.
- The Developer should implement approved designs.
- The QA Reviewer should independently inspect changes and identify defects.
- Avoid assigning the same work to multiple agents.
- Share relevant findings between agents to prevent repeated analysis.
- Do not allow agents to make conflicting changes to the same files simultaneously.
- Agents must respect all project security and Git approval requirements.
- The orchestrator must verify that implementation and review are complete before reporting success.

## 13. Required Development Workflow

For every development request:

1. Understand the requested functionality and expected outcome.
2. Inspect existing implementation and relevant project documentation.
3. Identify reusable code and existing dependencies.
4. Evaluate security, performance, scalability, and compatibility.
5. Create a concise implementation plan for non-trivial tasks.
6. Implement the smallest complete solution.
7. Add or update relevant tests.
8. Run appropriate tests and validation.
9. Review changes for redundancy, security, performance, and maintainability.
10. Summarize modified files, implementation decisions, and test results.

For simple changes, avoid unnecessary planning and extensive investigation.

## 14. Final Engineering Decision Rule

Always choose the solution that provides the best balance of:

1. Correctness and reliability.
2. Security and privacy.
3. Performance and efficiency.
4. Scalability.
5. Maintainability.
6. Development cost and complexity.

Do not optimize blindly. Measure when appropriate.

Do not introduce complexity without a meaningful benefit.

The objective is to build MailOrchestra as a secure, reliable, high-performance, scalable, and maintainable production-quality application.
## Development Workflow

1. Understand requirements.
2. Inspect existing implementation.
3. Create an implementation plan.
4. Implement changes.
5. Run relevant tests.
6. Review code quality.
7. Summarize changes and remaining issues.

## 15. Session Context

* **Start of task:** Before starting a new multi-file feature or refactor, read `SESSION_LOG.md` to understand recent file moves and active components instead of running `git log`.
* **End of task:** When asked to "wrap up" or "update session log", update `SESSION_LOG.md` with any architectural changes, new endpoints, or directory moves from the current session, pruning outdated entries to keep the file under 25 lines.

## Important Rule

Never rewrite existing functionality without
understanding its dependencies and impact.





	
	