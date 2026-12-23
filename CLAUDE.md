# Claude Code guide

Read @AGENTS.md first. It holds ownership, commands and rules.

## Frontend notes

- Feature code lives in `apps/web/src/features/<name>`; route files stay thin.
- Server components by default on the marketing site. App screens are client components because data comes through TanStack Query.
- Query keys and mutations live in `apps/web/src/services/queries.ts`.
- After changing a mock, run the web tests: `client.test.ts` calls every endpoint and validates it against the contract.
- Playwright is pinned to match the installed browser. Do not bump it casually.
- Look at a screenshot before calling visual work done.
