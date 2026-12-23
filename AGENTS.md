# Agent guide

Two agents share this repository. Stay on your side of the contract.

| Owner             | Paths                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Frontend (Claude) | `apps/web`, `packages/ui`, `docs` other than backend docs                                                                    |
| Backend (Codex)   | `apps/worker`, `packages/database`, `packages/integrations`, `supabase`, `apps/web/src/app/api` if route handlers are chosen |
| **Shared**        | `packages/contracts`, `packages/config`. Propose changes in their own commit and run `pnpm docs:api`                         |

## Commands

`pnpm install` · `pnpm dev` · `pnpm check` · `pnpm build && pnpm test:e2e`

## Rules

1. The registry in `packages/contracts/src/api.ts` is the only frontend-to-backend interface. Add an endpoint there first.
2. UI code imports `api` from `@/services`. Never import from `services/mock`, and never call `fetch` in a component.
3. Prices, forecasts, eligibility and status transitions belong to the server. Do not compute them in components.
4. Every performance number is a `Metric` with provenance, shown with `<MetricValue>` or `<ProvenanceBadge>`. Unavailable is `null`, never `0`.
5. Show "Live" only through `isConfirmedLive()`.
6. Never describe a weather warning as damage.
7. Never claim partners, results, inventory or endorsements. Demo entities carry "Demo" in their name.
8. No secrets in `NEXT_PUBLIC_*` variables or client code.
9. Money is integer cents until `formatMoney`.
10. New screens need loading, empty, error and success states, and keyboard access. Forms use `<Field>`.

Start with `docs/BACKEND_HANDOFF.md` if you are building the backend.
