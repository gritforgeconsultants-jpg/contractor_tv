# Architecture

```mermaid
flowchart LR
  UI[Pages and features] --> Q[TanStack Query hooks]
  Q --> C{{ApiClient interface}}
  C -->|NEXT_PUBLIC_API_MODE=mock| M[Mock adapter<br/>IndexedDB]
  C -->|NEXT_PUBLIC_API_MODE=http| H[HTTP adapter]
  H --> B[Backend /api/v1]
  K[packages/contracts<br/>endpoint registry] -.types + validation.-> C
  K -.same schemas.-> B
  B --> W[Worker] --> X[Ad providers, renderer, weather, payments]
```

## The seam

`packages/contracts/src/api.ts` is a registry: method, path, input schema and output schema for every operation. From it we derive the `ApiClient` type, the HTTP adapter, mock validation and `docs/API_CONTRACTS.md`.

- **UI code imports `api` from `@/services`** and nothing deeper. It cannot tell which adapter is running.
- **Both adapters validate input and output** with the registry. A mock that drifts from the contract fails in tests; a backend that drifts fails with a clear error.
- **Switching to the real backend is one variable**: `NEXT_PUBLIC_API_MODE=http`. The mock code is then never downloaded, because it is behind a dynamic import.

## Folders in `apps/web/src`

| Folder            | Holds                                                       |
| ----------------- | ----------------------------------------------------------- |
| `app/(marketing)` | Public site. Server components, statically rendered         |
| `app/(auth)`      | Login, signup, password reset                               |
| `app/(app)`       | Contractor application behind the session guard             |
| `app/admin`       | Internal portal behind the `platform_admin` guard           |
| `features/<name>` | Screens and logic for one feature                           |
| `components`      | Shared composites: map, charts, shells                      |
| `services`        | `ApiClient` adapters. Mock data lives here and nowhere else |
| `lib`             | Pure helpers: formatting, CSV, labels                       |

## Decisions

| Decision                                                     | Reason                                                                                                                                                           |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business rules stay on the server                            | Prices, forecasts, eligibility and status changes come from endpoints. The client shows them. Mock versions exist only so the screens work                       |
| Session in HttpOnly cookies, not the Supabase browser client | An XSS bug cannot steal a token it cannot read                                                                                                                   |
| Client guards are convenience only                           | `SessionGate` redirects for good UX. Authorization belongs to the backend                                                                                        |
| One canvas renderer for commercials                          | `features/studio/render.ts` draws previews, thumbnails and the draft export, so what you approve is what you saw. The broadcast master is still a backend render |
| Two map renderers, one interface                             | Mapbox GL when `NEXT_PUBLIC_MAPBOX_TOKEN` is set, otherwise an SVG map with no network calls. It also serves tests and token outages                             |
| TypeScript 6.0 and ESLint 9                                  | typescript-eslint does not yet support TypeScript 7, and eslint-config-next's plugins do not support ESLint 10                                                   |
| Light theme only                                             | One theme done properly. Tokens are CSS variables, so white label or dark mode can override them                                                                 |

## Agency readiness

`Session.memberships` already models one user across many accounts, `Role` includes `agency_admin`, and `TenantBranding` defines white label settings. Colors come from CSS variables. Nothing in the UI hardcodes a single account. The switcher and client reporting are deliberately not built.
