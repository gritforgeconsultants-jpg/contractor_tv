# ContractorTV

Self-service streaming TV advertising for contractors: make a commercial, choose a service area, set a budget, submit for review, and see what came back.

**Status: demonstration frontend.** Every number, customer, provider and storm in the app is invented and labeled as such. There is no backend, no advertising partner and no payment processing yet.

## Run it

```bash
corepack enable          # Node 22+
pnpm install
pnpm dev                 # http://localhost:3000
```

Open **Explore the demo** on the login page to enter as a contractor or an administrator. No environment variables are needed.

## Check it

| Command         | What it does                                                          |
| --------------- | --------------------------------------------------------------------- |
| `pnpm check`    | Format, lint, types, unit tests, API doc drift, production build      |
| `pnpm test:e2e` | Playwright flows and axe accessibility scans (run `pnpm build` first) |
| `pnpm docs:api` | Regenerate `docs/API_CONTRACTS.md` from the contracts                 |

## Where things are

| Path                                                                    | Contents                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`                                                              | Next.js app: marketing site, contractor app, admin portal                                                                                                                                                                                                                                       |
| `packages/contracts`                                                    | Zod schemas and the typed endpoint registry. **Start here**                                                                                                                                                                                                                                     |
| `packages/ui`                                                           | Design system                                                                                                                                                                                                                                                                                   |
| `apps/worker`, `packages/database`, `packages/integrations`, `supabase` | Reserved for the backend                                                                                                                                                                                                                                                                        |
| `docs`                                                                  | [Product](docs/PRODUCT.md) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API_CONTRACTS.md) · [Design system](docs/DESIGN_SYSTEM.md) · [User flows](docs/USER_FLOWS.md) · [Integrations](docs/INTEGRATIONS.md) · [Backend handoff](docs/BACKEND_HANDOFF.md) · [Progress](docs/PROGRESS.md) |
