# User flows

Flows marked ✓ are covered by Playwright in `apps/web/e2e`.

## Sign up and onboard ✓

`/signup` → `/onboarding` (business, brand, services, area, budget and goals) → `/dashboard`. Answers autosave. Leaving and returning resumes at the same step. An account that has not finished is sent back to onboarding.

## Launch a campaign ✓

`/campaigns` → **New campaign** → seven steps → **Submit for review**.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> in_review: customer submits
  in_review --> approved: admin approves
  in_review --> changes_requested: admin returns it
  in_review --> rejected
  changes_requested --> draft: customer edits a copy
  approved --> submitted_to_provider: worker sends it
  submitted_to_provider --> scheduled: provider confirms
  submitted_to_provider --> rejected: provider declines
  scheduled --> live: provider reports delivery
  live --> paused
  paused --> live: provider confirms
  live --> completed
```

Only a provider confirmation moves a campaign to `live`. The drafts list lets a customer resume.

## Make a commercial ✓

`/studio` → AI, template or upload → `/studio/[id]` editor → **Request render** → watch → **Approve** or **Request changes** → platform review → selectable in campaigns. An approved commercial is locked, so what aired is what was approved. **Edit a copy** starts a new draft.

## StormWatch ✓

`/stormwatch` → create a trigger → matching event → **awaiting approval** → approve → campaign goes through normal provider confirmation. Automatic activation is an opt-in with consent. **Pause all** stops activations immediately.

## Work a lead ✓

`/leads` → open → set status, value, appointment, reminder and notes → mark won with revenue → dashboard revenue. Export CSV of the current filter.

## Admin review ✓

`/admin` → campaign approvals → approve, return with a note, or reject. Every action is written to the audit log.
