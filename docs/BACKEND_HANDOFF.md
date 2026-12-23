# Backend handoff

For Codex, or whoever builds the server. The frontend is complete against a mock. Your job is to make `/api/v1` behave like that mock where it is honest, and better than it where it cheats.

## Start here

1. Read `packages/contracts/src/api.ts`. It defines every endpoint. `docs/API_CONTRACTS.md` is the readable version.
2. Read `apps/web/src/services/mock/index.ts`. It is an executable description of the rules, not production code. Do not copy its forecast or attribution formulas.
3. Serve the API on the **same origin** at `/api/v1`, so cookies work without cross-site rules.
4. Set `NEXT_PUBLIC_API_MODE=http` in `apps/web/.env.local` and run the app. No UI code changes. A response that breaks the contract is reported as an error, with details in the browser console.

Import the same Zod schemas on the server. Parse every input with `endpoint.input`, and check outputs with `endpoint.output` in tests.

## Build order

| Phase                          | Endpoints                                        | Done when                                                                                                                          |
| ------------------------------ | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| 0. **Sign an ad provider**     | none                                             | You have written terms on minimums, targeting, reporting delay and creative specs. This decides whether the rest is worth building |
| 1. Accounts                    | `auth`, `onboarding`, `business`, `assets`       | A real user can sign up, resume onboarding and upload a logo                                                                       |
| 2. Commercials                 | `creatives`, render worker                       | A commercial renders to a broadcast file and can be approved                                                                       |
| 3. Campaigns, operated by hand | `geo`, `providers`, `campaigns`, `admin.decide*` | Staff can approve a campaign, book it with the provider manually and record the confirmation                                       |
| 4. Money                       | `billing`                                        | Cards, budget charges, itemized invoices                                                                                           |
| 5. Proof                       | `leads`, `dashboard`                             | Tracked calls and provider reports appear with correct provenance                                                                  |
| 6. Automation                  | Provider API sync, `storm`                       | Nobody re-types data                                                                                                               |

Phase 3 is manual on purpose. Ten customers served by hand will teach you more than an integration built on guesses.

## Suggested tables

Every customer-owned table has `account_id` and row-level security.

| Table                                                                     | Notes                                                                    |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `accounts`, `memberships`                                                 | A user can belong to many accounts. This is what agencies will use later |
| `business_profiles`, `onboarding_drafts`, `territories`                   | One profile and one draft per account                                    |
| `assets`                                                                  | Status `uploading`, `ready` or `failed`. Files live in private storage   |
| `creatives`, `creative_versions`                                          | Versions are immutable. An approval points at a version                  |
| `campaign_drafts`, `campaigns`, `campaign_status_events`                  | Status history is append-only                                            |
| `provider_confirmations`                                                  | One row per provider message, with the raw payload                       |
| `delivery_daily`                                                          | Campaign, ZIP and day. Upsert, because providers restate numbers         |
| `leads`, `lead_activity`, `tracking_numbers`                              |                                                                          |
| `storm_triggers`, `weather_events`, `trigger_matches`, `automation_state` |                                                                          |
| `ledger_entries`, `invoices`, `reconciliations`                           | Double entry. Media is a pass-through, not revenue                       |
| `jobs`, `support_tickets`, `feature_flags`, `audit_log`                   | `audit_log` allows insert only                                           |

## Rules the server must enforce

The interface follows these, but the interface can be bypassed.

### Accounts and access

- Take the account from the session. Never trust an account id from the client. Something in another account is `not_found`, not `forbidden`.
- Enforce roles. Viewers read, managers run campaigns, only owners change billing. The mock does **not** enforce the last two.
- `auth.demoLogin` returns 404 in production.
- Reject writes whose `Origin` is not ours. Rate limit login, signup, password reset and demo requests.

### Campaign status

```mermaid
stateDiagram-v2
  [*] --> in_review: submit
  in_review --> changes_requested: staff
  in_review --> rejected: staff
  in_review --> submitted_to_provider: staff approve
  submitted_to_provider --> scheduled: provider confirms
  submitted_to_provider --> rejected: provider refuses
  scheduled --> live: provider reports delivering
  live --> paused: provider confirms pause
  paused --> live: provider confirms resume
  live --> completed: provider reports ended
```

- **`live` requires a provider confirmation with status `delivering`.** Never set it from a date, an approval or a successful API call.
- `submit` runs in one transaction: validate every step, check provider capabilities, check the commercial is approved, check a payment method exists, recompute the quote and compare it with `acknowledgedTotalCents`. A different total is a `conflict`.
- `submit` is idempotent on `draftId`. A double click must not buy two campaigns. Use a unique constraint, not a lookup.
- Store the accepted terms version, the creative rights confirmation, the time and the user.
- Pause and resume are requests. Change the status when the provider confirms.

### Commercials

- Autosave sends `revision`. If it is stale, return `conflict`.
- Queued, rendering, ready and approved commercials are locked. Editing means duplicating.
- Scene lengths must add up to 15 or 30 seconds.
- Customer approval sets `status: approved` and `platformReview: pending`. Both approvals are required before a campaign goes to a provider.
- Generated scripts must not contain guarantees, invented reviews, prices or damage claims. Check this on the server, after the model answers.

### StormWatch

- Default to manual approval. Automatic activation needs `consentToAutomatic`. Store who agreed and when, and ask again if the caps increase.
- Enforce the daily, event and monthly caps in the same transaction that creates the campaign. Two storms in the same minute must not both pass the check.
- Check both pauses, the customer's and the platform halt, **at activation time**.
- Deduplicate events by source id. Warnings are updated and reissued constantly.
- Never raise `evidence` above what the source says. Only an inspection or official survey is `confirmed_damage`.

### Numbers

| Metric                                                | Allowed provenance                                 |
| ----------------------------------------------------- | -------------------------------------------------- |
| Spend, impressions, completed views                   | `actual`, once the provider has reported that day  |
| Reach, frequency                                      | `estimated`                                        |
| Calls to a tracking number, form submissions          | `actual`                                           |
| Cost per lead, attributed revenue, return on ad spend | `modeled`, unless every lead behind it is verified |
| Not reported yet                                      | `unavailable`, with `value: null`                  |

`verified` attribution means a call to the campaign's own number or a visit from its own QR code. Timing or location alone is at most `possible`.

### Money

- Integer cents everywhere. The server calculates every total.
- `addPaymentMethod` returns the payment processor's hosted page. Card numbers never reach us.
- Verify webhook signatures and make handlers idempotent.

### Uploads

`assets.createUpload` returns a short-lived signed URL. The browser sends the file with `PUT`, then calls `completeUpload`. On completion, detect the real file type, scan it, limit the size and read the duration. Never serve uploaded SVG or HTML from the app's origin.

## Worker jobs

| Job                   | Trigger                 | Must handle                                                             |
| --------------------- | ----------------------- | ----------------------------------------------------------------------- |
| Render commercial     | `requestRender`         | Report `renderProgress`. On failure set `render_failed`                 |
| Submit to provider    | Staff approval          | Idempotency key. Unknown outcome means ask the provider, not send again |
| Sync provider status  | Every few minutes       | Out-of-order messages                                                   |
| Sync delivery reports | Hourly                  | Restated days, late data                                                |
| Match leads           | New call, form or visit | Store the reason shown to the customer                                  |
| Poll weather          | Every minute            | Stale feed: stop activating and show the last update time               |
| Reconcile media       | Monthly                 | Variance needs a person                                                 |

The layout in `apps/web/src/features/studio/render.ts` is a 1600 × 900 canvas. Render the master from the same scene data, so customers get what they approved. Provider specs decide codec, bitrate and loudness.

## Where the mock cheats

| Mock behavior                                             | What production needs                            |
| --------------------------------------------------------- | ------------------------------------------------ |
| Renders and provider confirmations finish after 6 seconds | Real jobs                                        |
| Scripts come from templates                               | A model with claim checks, or keep the templates |
| CPM of $28 to $42, and reach arithmetic                   | The provider's forecast                          |
| ZIP boundaries are approximations, for one Texas market   | Census ZCTA or provider boundaries, nationwide   |
| Tracking numbers are fixed                                | Provisioned per campaign                         |
| Weather is invented                                       | A real feed                                      |
| Feature flags change nothing                              | Evaluated on the server                          |

## Contract gaps to settle together

These were left out because they depend on backend choices. Add each to the registry first.

- Completing a password reset, and accepting a team invitation, from an emailed link.
- Pagination. `leads.list` and `admin.overview` return everything, which is fine for a pilot and wrong at scale. Split `admin.overview` first.
- Inbound webhooks for call tracking, payments and the provider. They are server to server, so they do not belong in this registry.
- Notification preferences and SMS consent.
- Captions for uploaded commercials.

## Security checklist

- [ ] HttpOnly, Secure, SameSite cookies
- [ ] Row-level security, with tests that try to read another account
- [ ] Secrets only in the server and worker
- [ ] A Content Security Policy. `next.config.ts` sets the other headers but not this, because it depends on your storage and payment hosts
- [ ] Audit entry for every staff action
- [ ] Lead data retention and deletion
- [ ] Call recording consent by state

## Before you say it works

- Run `pnpm check`, then `pnpm build && pnpm test:e2e`.
- Run contract tests: call every endpoint and parse the answer with its output schema. `apps/web/src/services/client.test.ts` shows how.
- Test two simultaneous submits, two simultaneous storm activations and a repeated webhook.
