# API contracts

> Generated from `packages/contracts/src/api.ts` by `pnpm docs:api`. Do not edit by hand; CI fails if it drifts.

## Conventions

- Base path: `/api/v1`. JSON in, JSON out. Success returns the output type directly, without an envelope.
- **Auth**: Supabase-compatible. The backend exchanges credentials with Supabase Auth and keeps tokens in `HttpOnly`, `Secure`, `SameSite=Lax` cookies. The browser never sees a token. The active account comes from the session, never from a client-supplied id.
- **Access levels**: `public`, `member` (any role on the active account) and `admin` (`platform_admin` only). Client route guards are a convenience. The server must enforce access.
- **CSRF**: reject state-changing requests whose `Origin` is not ours.
- **Money** is integer US cents. **Dates** are `YYYY-MM-DD` in the account timezone. **Instants** are UTC ISO 8601.
- **Paths**: `:name` segments come from the input object. Remaining `GET` and `DELETE` fields go in the query string as strings; other methods send a JSON body.
- **Errors**: any non-2xx returns `{ "error": { "code", "message", "fieldErrors"?, "requestId"? } }`. `message` is shown to customers.
- **Provenance**: every `Metric` carries `actual`, `estimated`, `modeled` or `unavailable`. Unavailable means `value: null`, never zero.
- **Validate on both sides** with the same Zod schema. The client also parses responses, so contract drift fails loudly.
- `POST /campaigns` is idempotent on `draftId`: a repeat returns the campaign already created.

| code | HTTP | Meaning |
|---|---|---|
| validation_failed | 422 | Input failed schema or business rules |
| unauthenticated | 401 | No session, or it expired |
| forbidden | 403 | Role does not allow this |
| not_found | 404 | Missing, or belongs to another account |
| conflict | 409 | Stale revision, or price changed since the user saw it |
| unsupported_by_provider | 422 | The selected provider cannot do this |
| payment_required | 402 | No valid payment method or past due |
| rate_limited | 429 | Slow down |
| unavailable | 503 | Temporary outage |
| internal | 500 | Unexpected failure |

## auth

### `GET /auth/session`

Current session, or null when signed out. Client: `api.auth.session`. Access: `public`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
    user: {
      id: string
      email: email
      fullName: string
    }
    memberships: Array<{ … }>
    activeAccountId: string
    onboardingComplete: boolean
    expiresAt: date-time
    isDemo: boolean
  } | null
```

</details>

### `POST /auth/login`

Sign in. Sets an HttpOnly session cookie. Client: `api.auth.login`. Access: `public`.

<details><summary>Input and output</summary>

```ts
// input
{
  email: email
  password: string
}

// output
{
  user: {
    id: string
    email: email
    fullName: string
  }
  memberships: Array<{
      accountId: string
      accountName: string
      role: "owner" | "manager" | "viewer" | "agency_admin" | "platform_admin"
    }>
  activeAccountId: string
  onboardingComplete: boolean
  expiresAt: date-time
  isDemo: boolean
}
```

</details>

### `POST /auth/signup`

Create a user and their first account. Client: `api.auth.signup`. Access: `public`.

<details><summary>Input and output</summary>

```ts
// input
{
  fullName: string
  businessName: string
  email: email
  password: string
  acceptTerms: true
}

// output
{
  user: {
    id: string
    email: email
    fullName: string
  }
  memberships: Array<{
      accountId: string
      accountName: string
      role: "owner" | "manager" | "viewer" | "agency_admin" | "platform_admin"
    }>
  activeAccountId: string
  onboardingComplete: boolean
  expiresAt: date-time
  isDemo: boolean
}
```

</details>

### `POST /auth/demo`

Open the demo as a contractor or administrator. Return 404 in production. Client: `api.auth.demoLogin`. Access: `public`.

<details><summary>Input and output</summary>

```ts
// input
{
  as: "contractor" | "admin"
}

// output
{
  user: {
    id: string
    email: email
    fullName: string
  }
  memberships: Array<{
      accountId: string
      accountName: string
      role: "owner" | "manager" | "viewer" | "agency_admin" | "platform_admin"
    }>
  activeAccountId: string
  onboardingComplete: boolean
  expiresAt: date-time
  isDemo: boolean
}
```

</details>

### `POST /auth/logout`

End the session. Client: `api.auth.logout`. Access: `public`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  ok: true
}
```

</details>

### `POST /auth/password-reset`

Email a reset link. Always returns ok, to avoid revealing which emails exist. Client: `api.auth.requestPasswordReset`. Access: `public`.

<details><summary>Input and output</summary>

```ts
// input
{
  email: email
}

// output
{
  ok: true
}
```

</details>

## marketing

### `POST /demo-requests`

Book a sales demo. Rate limit by IP. Client: `api.marketing.requestDemo`. Access: `public`.

<details><summary>Input and output</summary>

```ts
// input
{
  fullName: string
  businessName: string
  email: email
  phone: string
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  monthlyBudget: "under_1500" | "1500_5000" | "5000_15000" | "over_15000"
  preferredTime: "morning" | "midday" | "afternoon"
  notes?: string
}

// output
{
  ok: true
}
```

</details>

## onboarding

### `GET /onboarding`

Saved onboarding answers. Client: `api.onboarding.get`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  step: integer
  values: Record<string, unknown>
  updatedAt: date-time | null
}
```

</details>

### `PUT /onboarding`

Autosave onboarding answers. Client: `api.onboarding.save`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  step: integer
  values: Record<string, unknown>
}

// output
{
  step: integer
  values: Record<string, unknown>
  updatedAt: date-time | null
}
```

</details>

### `POST /onboarding/complete`

Validate everything and create the business profile. Client: `api.onboarding.complete`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  businessName: string
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  website: string
  phone: string
  address: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactName: string
  contactEmail: email
  licenseNumber?: string
  logoAssetId?: string | null
  logoUrl?: string,null
  brandColors: {
    primary: string
    secondary: string
  }
  services: Array<string>
  serviceAreas: Array<{ … }>
  averageJobValueCents: integer
  monthlyBudgetCents: integer
  objectives: Array<"brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response">
}

// output
{
  businessName: string
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  website: uri
  phone: string
  address: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactName: string
  contactEmail: email
  licenseNumber: string
  logoAssetId: string | null
  logoUrl: string,null
  brandColors: {
    primary: string
    secondary: string
  }
  services: Array<string>
  serviceAreas: Array<{ … }>
  averageJobValueCents: integer
  monthlyBudgetCents: integer
  objectives: Array<"brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response">
}
```

</details>

## business

### `GET /business`

Business profile for the active account. Client: `api.business.get`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  businessName: string
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  website: uri
  phone: string
  address: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactName: string
  contactEmail: email
  licenseNumber: string
  logoAssetId: string | null
  logoUrl: string,null
  brandColors: {
    primary: string
    secondary: string
  }
  services: Array<string>
  serviceAreas: Array<{ … }>
  averageJobValueCents: integer
  monthlyBudgetCents: integer
  objectives: Array<"brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response">
}
```

</details>

### `PUT /business`

Replace the business profile. Client: `api.business.update`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  businessName: string
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  website: string
  phone: string
  address: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactName: string
  contactEmail: email
  licenseNumber?: string
  logoAssetId?: string | null
  logoUrl?: string,null
  brandColors: {
    primary: string
    secondary: string
  }
  services: Array<string>
  serviceAreas: Array<{ … }>
  averageJobValueCents: integer
  monthlyBudgetCents: integer
  objectives: Array<"brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response">
}

// output
{
  businessName: string
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  website: uri
  phone: string
  address: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactName: string
  contactEmail: email
  licenseNumber: string
  logoAssetId: string | null
  logoUrl: string,null
  brandColors: {
    primary: string
    secondary: string
  }
  services: Array<string>
  serviceAreas: Array<{ … }>
  averageJobValueCents: integer
  monthlyBudgetCents: integer
  objectives: Array<"brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response">
}
```

</details>

### `GET /business/team`

Team members and pending invitations. Client: `api.business.team`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    fullName: string
    email: email
    role: "owner" | "manager" | "viewer" | "agency_admin" | "platform_admin"
    status: "active" | "invited"
  }>
```

</details>

### `POST /business/team`

Invite a teammate. Owner only. Client: `api.business.invite`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  email: email
  role: "manager" | "viewer"
}

// output
{
  id: string
  fullName: string
  email: email
  role: "owner" | "manager" | "viewer" | "agency_admin" | "platform_admin"
  status: "active" | "invited"
}
```

</details>

### `DELETE /business/team/:id`

Remove a teammate or invitation. The owner cannot be removed. Client: `api.business.removeMember`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  ok: true
}
```

</details>

## geo

### `GET /geo/search`

Find ZIP codes, cities and counties. Client: `api.geo.search`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  query: string
  type?: "zip" | "city" | "county"
}

// output
Array<{
    id: string
    type: "zip" | "city" | "county"
    name: string
    detail: string
    center: Array<unknown>
    estimatedHouseholds: integer
  }>
```

</details>

### `POST /geo/summary`

De-duplicated totals for a set of areas. Client: `api.geo.summarize`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  include: Array<{ … }>
  exclude: Array<{ … }>
}

// output
{
  estimatedHouseholds: integer
  zipCount: integer
  squareMiles: number
  warnings: Array<string>
}
```

</details>

### `GET /territories`

Saved territories. Client: `api.geo.territories`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    name: string
    include: Array<{ … }>
    exclude: Array<{ … }>
  }>
```

</details>

### `POST /territories`

Save a reusable territory. Client: `api.geo.saveTerritory`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  name: string
  include: Array<{ … }>
  exclude: Array<{ … }>
}

// output
{
  id: string
  name: string
  include: Array<{ … }>
  exclude: Array<{ … }>
}
```

</details>

### `DELETE /territories/:id`

Delete a saved territory. Client: `api.geo.deleteTerritory`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  ok: true
}
```

</details>

## providers

### `GET /providers`

Advertising providers this account may use, with capabilities. Client: `api.providers.list`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    name: string
    description: string
    status: "operational" | "degraded" | "down" | "not_connected"
    capabilities: {
      targeting: Array<"zip" | "city" | "county" | "radius">
      exclusions: boolean
      dayparting: boolean
      audiences: boolean
      maxRadiusMiles: number,null
      creativeDurations: Array<15 | 30>
      minimumMonthlyMediaCents: integer
      reviewBusinessDays: integer
    }
  }>
```

</details>

### `GET /providers/:providerId/audiences`

Provider-approved audiences. Client: `api.providers.audiences`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  providerId: string
}

// output
Array<{
    id: string
    providerId: string
    name: string
    description: string
    dataSource: string
    availability: "available" | "limited" | "unavailable"
    estimatedReach: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    cpmSurchargeCents: integer
    restrictions: Array<string>
  }>
```

</details>

## dashboard

### `GET /dashboard`

Account performance for a date range. Client: `api.dashboard.get`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  from: date
  to: date
}

// output
{
  range: {
    from: date
    to: date
  }
  metrics: Record<string, unknown>
  daily: Array<{
      date: date
      mediaSpendCents: integer
      impressions: integer
      websiteVisits: integer
      calls: integer
      leads: integer
    }>
  geography: Array<{
      locationId: string
      name: string
      impressions: integer
      leads: integer
      spendCents: integer
    }>
  alerts: Array<{
      id: string
      severity: "info" | "warning" | "critical" | "success"
      title: string
      message: string
      href: string,null
      createdAt: date-time
    }>
  dataCompleteThrough: date-time
}
```

</details>

## campaigns

### `GET /campaigns`

All campaigns, newest first. Client: `api.campaigns.list`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    name: string
    objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
    status: "draft" | "in_review" | "changes_requested" | "approved" | "submitted_to_provider" | "scheduled" | "live" | "paused" | "completed" | "rejected"
    providerId: string
    providerConfirmation: { … } | null
    reviewNote: string,null
    services: Array<string>
    offer: string
    callToAction: string
    landingPage: string
    trackingPhone: string
    include: Array<{ … }>
    exclude: Array<{ … }>
    audienceIds: Array<string>
    creativeId: string
    budgetType: "monthly" | "total"
    mediaBudgetCents: integer
    startDate: date
    endDate: date | null
    dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
    source: "manual" | "stormwatch"
    createdAt: date-time
    metrics: {
      mediaSpend: { … }
      impressions: { … }
      completionRate: { … }
      leads: { … }
      costPerLead: { … }
    }
    pacing: { … } | null
  }>
```

</details>

### `GET /campaigns/:id`

One campaign. Client: `api.campaigns.get`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  name: string
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  status: "draft" | "in_review" | "changes_requested" | "approved" | "submitted_to_provider" | "scheduled" | "live" | "paused" | "completed" | "rejected"
  providerId: string
  providerConfirmation: {
      providerId: string
      externalCampaignId: string
      status: "received" | "scheduled" | "delivering" | "paused" | "ended" | "rejected"
      confirmedAt: date-time
    } | null
  reviewNote: string,null
  services: Array<string>
  offer: string
  callToAction: string
  landingPage: string
  trackingPhone: string
  include: Array<{ … }>
  exclude: Array<{ … }>
  audienceIds: Array<string>
  creativeId: string
  budgetType: "monthly" | "total"
  mediaBudgetCents: integer
  startDate: date
  endDate: date | null
  dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  source: "manual" | "stormwatch"
  createdAt: date-time
  metrics: {
    mediaSpend: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    impressions: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    completionRate: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    leads: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    costPerLead: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
  }
  pacing: {
      spentCents: integer
      expectedCents: integer
      budgetCents: integer
      periodEnd: date
    } | null
}
```

</details>

### `GET /campaign-drafts`

Unfinished campaigns. Client: `api.campaigns.drafts`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    step: integer
    values: {
      name: string
      objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response" | null
      services: Array<string>
      offer: string
      callToAction: string
      landingPage: string
      trackingPhone: string
      providerId: string
      include: Array<{ … }>
      exclude: Array<{ … }>
      audienceIds: Array<string>
      creativeId: string
      budgetType: "monthly" | "total"
      mediaBudgetCents: integer
      startDate: string
      endDate: string,null
      dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
    }
    updatedAt: date-time
  }>
```

</details>

### `GET /campaign-drafts/:id`

One draft. Client: `api.campaigns.getDraft`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  step: integer
  values: {
    name: string
    objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response" | null
    services: Array<string>
    offer: string
    callToAction: string
    landingPage: string
    trackingPhone: string
    providerId: string
    include: Array<{ … }>
    exclude: Array<{ … }>
    audienceIds: Array<string>
    creativeId: string
    budgetType: "monthly" | "total"
    mediaBudgetCents: integer
    startDate: string
    endDate: string,null
    dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  }
  updatedAt: date-time
}
```

</details>

### `POST /campaign-drafts`

Start a draft, prefilled from the business profile. Client: `api.campaigns.createDraft`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  creativeId?: string
  fromCampaignId?: string
}

// output
{
  id: string
  step: integer
  values: {
    name: string
    objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response" | null
    services: Array<string>
    offer: string
    callToAction: string
    landingPage: string
    trackingPhone: string
    providerId: string
    include: Array<{ … }>
    exclude: Array<{ … }>
    audienceIds: Array<string>
    creativeId: string
    budgetType: "monthly" | "total"
    mediaBudgetCents: integer
    startDate: string
    endDate: string,null
    dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  }
  updatedAt: date-time
}
```

</details>

### `PUT /campaign-drafts/:id`

Autosave a draft. Client: `api.campaigns.saveDraft`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  step: integer
  values: {
    name: string
    objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response" | null
    services: Array<string>
    offer: string
    callToAction: string
    landingPage: string
    trackingPhone: string
    providerId: string
    include: Array<{ … }>
    exclude: Array<{ … }>
    audienceIds: Array<string>
    creativeId: string
    budgetType: "monthly" | "total"
    mediaBudgetCents: integer
    startDate: string
    endDate: string,null
    dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  }
}

// output
{
  id: string
  step: integer
  values: {
    name: string
    objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response" | null
    services: Array<string>
    offer: string
    callToAction: string
    landingPage: string
    trackingPhone: string
    providerId: string
    include: Array<{ … }>
    exclude: Array<{ … }>
    audienceIds: Array<string>
    creativeId: string
    budgetType: "monthly" | "total"
    mediaBudgetCents: integer
    startDate: string
    endDate: string,null
    dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  }
  updatedAt: date-time
}
```

</details>

### `DELETE /campaign-drafts/:id`

Discard a draft. Client: `api.campaigns.deleteDraft`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  ok: true
}
```

</details>

### `POST /campaigns/quote`

Price and forecast a configuration. Authoritative for all fees. Client: `api.campaigns.quote`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  providerId: string
  include: Array<{ … }>
  exclude?: Array<{ … }>
  audienceIds?: Array<string>
  budgetType: "monthly" | "total"
  mediaBudgetCents: integer
  startDate: date
  endDate: date | null
  dayparts?: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  creativeId?: string
  targetFrequency?: number
}

// output
{
  lines: Array<{
      kind: "media" | "platform_fee" | "production" | "tax"
      label: string
      amountCents: integer
      detail: string
    }>
  totalCents: integer
  billingPeriod: "month" | "campaign"
  cpmCents: {
    low: integer
    high: integer
  }
  impressions: {
    low: integer
    high: integer
  }
  reach: {
    low: integer
    high: integer
  }
  assumptions: Array<string>
  warnings: Array<string>
  provenance: "estimated"
}
```

</details>

### `POST /campaigns`

Submit a draft for review. Idempotent per draftId. Client: `api.campaigns.submit`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  draftId: string
  acceptTerms: true
  confirmCreativeRights: true
  acknowledgedTotalCents: integer
}

// output
{
  id: string
  name: string
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  status: "draft" | "in_review" | "changes_requested" | "approved" | "submitted_to_provider" | "scheduled" | "live" | "paused" | "completed" | "rejected"
  providerId: string
  providerConfirmation: {
      providerId: string
      externalCampaignId: string
      status: "received" | "scheduled" | "delivering" | "paused" | "ended" | "rejected"
      confirmedAt: date-time
    } | null
  reviewNote: string,null
  services: Array<string>
  offer: string
  callToAction: string
  landingPage: string
  trackingPhone: string
  include: Array<{ … }>
  exclude: Array<{ … }>
  audienceIds: Array<string>
  creativeId: string
  budgetType: "monthly" | "total"
  mediaBudgetCents: integer
  startDate: date
  endDate: date | null
  dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  source: "manual" | "stormwatch"
  createdAt: date-time
  metrics: {
    mediaSpend: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    impressions: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    completionRate: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    leads: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    costPerLead: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
  }
  pacing: {
      spentCents: integer
      expectedCents: integer
      budgetCents: integer
      periodEnd: date
    } | null
}
```

</details>

### `POST /campaigns/:id/pause`

Ask the provider to pause. Client: `api.campaigns.pause`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  name: string
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  status: "draft" | "in_review" | "changes_requested" | "approved" | "submitted_to_provider" | "scheduled" | "live" | "paused" | "completed" | "rejected"
  providerId: string
  providerConfirmation: {
      providerId: string
      externalCampaignId: string
      status: "received" | "scheduled" | "delivering" | "paused" | "ended" | "rejected"
      confirmedAt: date-time
    } | null
  reviewNote: string,null
  services: Array<string>
  offer: string
  callToAction: string
  landingPage: string
  trackingPhone: string
  include: Array<{ … }>
  exclude: Array<{ … }>
  audienceIds: Array<string>
  creativeId: string
  budgetType: "monthly" | "total"
  mediaBudgetCents: integer
  startDate: date
  endDate: date | null
  dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  source: "manual" | "stormwatch"
  createdAt: date-time
  metrics: {
    mediaSpend: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    impressions: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    completionRate: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    leads: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    costPerLead: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
  }
  pacing: {
      spentCents: integer
      expectedCents: integer
      budgetCents: integer
      periodEnd: date
    } | null
}
```

</details>

### `POST /campaigns/:id/resume`

Ask the provider to resume. Client: `api.campaigns.resume`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  name: string
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  status: "draft" | "in_review" | "changes_requested" | "approved" | "submitted_to_provider" | "scheduled" | "live" | "paused" | "completed" | "rejected"
  providerId: string
  providerConfirmation: {
      providerId: string
      externalCampaignId: string
      status: "received" | "scheduled" | "delivering" | "paused" | "ended" | "rejected"
      confirmedAt: date-time
    } | null
  reviewNote: string,null
  services: Array<string>
  offer: string
  callToAction: string
  landingPage: string
  trackingPhone: string
  include: Array<{ … }>
  exclude: Array<{ … }>
  audienceIds: Array<string>
  creativeId: string
  budgetType: "monthly" | "total"
  mediaBudgetCents: integer
  startDate: date
  endDate: date | null
  dayparts: Array<"early_morning" | "daytime" | "early_evening" | "prime_time" | "late_night">
  source: "manual" | "stormwatch"
  createdAt: date-time
  metrics: {
    mediaSpend: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    impressions: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    completionRate: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    leads: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
    costPerLead: {
      value: number,null
      provenance: "actual" | "estimated" | "modeled" | "unavailable"
      source: string
      previous: number,null
      asOf: date-time | null
      note?: string
    }
  }
  pacing: {
      spentCents: integer
      expectedCents: integer
      budgetCents: integer
      periodEnd: date
    } | null
}
```

</details>

## assets

### `GET /assets`

Uploaded photos, videos and logos. Client: `api.assets.list`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    kind: "photo" | "video" | "logo"
    name: string
    mimeType: string
    sizeBytes: integer
    url: string
    status: "uploading" | "ready" | "failed"
    createdAt: date-time
  }>
```

</details>

### `POST /assets`

Reserve an asset and get a signed upload URL. PUT the bytes there, then call complete. Client: `api.assets.createUpload`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  kind: "photo" | "video" | "logo"
  name: string
  mimeType: string
  sizeBytes: integer
}

// output
{
  asset: {
    id: string
    kind: "photo" | "video" | "logo"
    name: string
    mimeType: string
    sizeBytes: integer
    url: string
    status: "uploading" | "ready" | "failed"
    createdAt: date-time
  }
  uploadUrl: string
}
```

</details>

### `POST /assets/:id/complete`

Verify the uploaded bytes (sniff type, scan) and mark ready. Client: `api.assets.completeUpload`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  kind: "photo" | "video" | "logo"
  name: string
  mimeType: string
  sizeBytes: integer
  url: string
  status: "uploading" | "ready" | "failed"
  createdAt: date-time
}
```

</details>

### `DELETE /assets/:id`

Delete an asset. `conflict` if a submitted commercial uses it. Client: `api.assets.remove`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  ok: true
}
```

</details>

## creatives

### `GET /creatives`

All commercials. Client: `api.creatives.list`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    name: string
    origin: "ai" | "template" | "upload"
    industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
    objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
    durationSec: 15 | 30
    businessName: string
    phone: string
    qrUrl: string
    offer: string
    brandColors: {
      primary: string
      secondary: string
    }
    logoAssetId: string | null
    voiceId: string
    musicId: string
    scenes: Array<{ … }>
    videoAssetId: string | null
    status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
    renderProgress: number | null
    masterUrl: string,null
    rejectionReason: string,null
    platformReview: "not_submitted" | "pending" | "approved" | "rejected"
    revision: integer
    updatedAt: date-time
  }>
```

</details>

### `GET /creatives/:id`

One commercial. Poll while queued or rendering. Client: `api.creatives.get`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}
```

</details>

### `GET /creative-templates`

Industry templates. Client: `api.creatives.templates`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    name: string
    industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
    description: string
    durations: Array<15 | 30>
    scenes: {
      s15: Array<{ … }>
      s30: Array<{ … }>
    }
  }>
```

</details>

### `GET /creative-voices`

Voices and licensed music. Client: `api.creatives.voices`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  voices: Array<{
      id: string
      name: string
      description: string
      pitch: number
      rate: number
    }>
  music: Array<{
      id: string
      name: string
      mood: string
      license: string
    }>
}
```

</details>

### `POST /creatives`

Create from AI, a template or an uploaded video. Client: `api.creatives.create`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  name: string
  origin: "ai" | "template" | "upload"
  templateId?: string
  videoAssetId?: string
  durationSec: 15 | 30
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  offer?: string
}

// output
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}
```

</details>

### `PUT /creatives/:id`

Save edits. `conflict` when queued, rendering or approved: approved commercials are locked, so duplicate instead. Client: `api.creatives.save`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}

// output
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}
```

</details>

### `POST /creatives/:creativeId/script`

Generate voiceover and on-screen text per scene. Must not invent claims, licenses or offers. Client: `api.creatives.generateScript`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  creativeId: string
  tone: "trustworthy" | "urgent" | "friendly"
  keyPoints?: string
}

// output
{
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
}
```

</details>

### `POST /creatives/:id/render`

Queue a broadcast render. Client: `api.creatives.requestRender`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}
```

</details>

### `POST /creatives/:id/approve`

Customer approves the rendered commercial. Client: `api.creatives.approve`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}
```

</details>

### `POST /creatives/:id/reject`

Customer rejects the render. Client: `api.creatives.reject`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  reason: string
}

// output
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}
```

</details>

### `POST /creatives/:id/duplicate`

Copy into a new draft. Client: `api.creatives.duplicate`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  id: string
  name: string
  origin: "ai" | "template" | "upload"
  industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
  objective: "brand_awareness" | "phone_calls" | "website_traffic" | "lead_generation" | "seasonal_promotion" | "storm_response"
  durationSec: 15 | 30
  businessName: string
  phone: string
  qrUrl: string
  offer: string
  brandColors: {
    primary: string
    secondary: string
  }
  logoAssetId: string | null
  voiceId: string
  musicId: string
  scenes: Array<{
      id: string
      label: string
      durationSec: number
      backdrop: "home_day" | "home_storm" | "roofline" | "interior_day" | "interior_night" | "yard" | "work_van" | "brand"
      assetId: string | null
      headline: string
      subline: string
      voiceover: string
      textPosition: "top" | "center" | "bottom"
      showLogo: boolean
      showPhone: boolean
      showQr: boolean
    }>
  videoAssetId: string | null
  status: "draft" | "queued" | "rendering" | "render_failed" | "ready_for_approval" | "approved" | "rejected"
  renderProgress: number | null
  masterUrl: string,null
  rejectionReason: string,null
  platformReview: "not_submitted" | "pending" | "approved" | "rejected"
  revision: integer
  updatedAt: date-time
}
```

</details>

## storm

### `GET /stormwatch`

Alerts, triggers, matches and pause state. Client: `api.storm.get`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  paused: boolean
  pausedAt: date-time | null
  spentThisMonthCents: integer
  events: Array<{
      id: string
      hazard: "hail" | "severe_thunderstorm" | "high_wind" | "tornado" | "extreme_heat" | "freeze" | "heavy_rain" | "flood" | "snowstorm"
      evidence: "forecast" | "watch" | "warning" | "observed_report" | "confirmed_damage"
      title: string
      description: string
      areas: Array<{ … }>
      source: string
      startsAt: date-time
      endsAt: date-time
      isActive: boolean
    }>
  triggers: Array<{
      id: string
      name: string
      enabled: boolean
      hazards: Array<"hail" | "severe_thunderstorm" | "high_wind" | "tornado" | "extreme_heat" | "freeze" | "heavy_rain" | "flood" | "snowstorm">
      minimumEvidence: "forecast" | "watch" | "warning" | "observed_report" | "confirmed_damage"
      areas: Array<{ … }>
      creativeId: string
      dailyBudgetCents: integer
      eventBudgetCapCents: integer
      monthlyBudgetCapCents: integer
      durationDays: integer
      activation: "manual" | "automatic"
      automaticConsentAt: date-time | null
    }>
  matches: Array<{
      id: string
      triggerId: string
      triggerName: string
      event: { … }
      status: "awaiting_approval" | "approved" | "declined" | "expired" | "blocked_by_pause"
      proposedBudgetCents: integer
      campaignId: string | null
      createdAt: date-time
    }>
  historyAvailable: boolean
  feedUpdatedAt: date-time
}
```

</details>

### `PUT /stormwatch/triggers`

Create or replace a trigger. Record consent for automatic activation. Client: `api.storm.saveTrigger`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  name: string
  enabled: boolean
  hazards: Array<"hail" | "severe_thunderstorm" | "high_wind" | "tornado" | "extreme_heat" | "freeze" | "heavy_rain" | "flood" | "snowstorm">
  minimumEvidence: "forecast" | "watch" | "warning" | "observed_report" | "confirmed_damage"
  areas: Array<{ … }>
  creativeId: string
  dailyBudgetCents: integer
  eventBudgetCapCents: integer
  monthlyBudgetCapCents: integer
  durationDays: integer
  activation?: "manual" | "automatic"
  id?: string
  consentToAutomatic?: boolean
}

// output
{
  id: string
  name: string
  enabled: boolean
  hazards: Array<"hail" | "severe_thunderstorm" | "high_wind" | "tornado" | "extreme_heat" | "freeze" | "heavy_rain" | "flood" | "snowstorm">
  minimumEvidence: "forecast" | "watch" | "warning" | "observed_report" | "confirmed_damage"
  areas: Array<{ … }>
  creativeId: string
  dailyBudgetCents: integer
  eventBudgetCapCents: integer
  monthlyBudgetCapCents: integer
  durationDays: integer
  activation: "manual" | "automatic"
  automaticConsentAt: date-time | null
}
```

</details>

### `DELETE /stormwatch/triggers/:id`

Delete a trigger. Client: `api.storm.deleteTrigger`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  ok: true
}
```

</details>

### `POST /stormwatch/matches/:id/decision`

Approve or decline a proposed activation. Client: `api.storm.decideMatch`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  approve: boolean
}

// output
{
  id: string
  triggerId: string
  triggerName: string
  event: {
    id: string
    hazard: "hail" | "severe_thunderstorm" | "high_wind" | "tornado" | "extreme_heat" | "freeze" | "heavy_rain" | "flood" | "snowstorm"
    evidence: "forecast" | "watch" | "warning" | "observed_report" | "confirmed_damage"
    title: string
    description: string
    areas: Array<{ … }>
    source: string
    startsAt: date-time
    endsAt: date-time
    isActive: boolean
  }
  status: "awaiting_approval" | "approved" | "declined" | "expired" | "blocked_by_pause"
  proposedBudgetCents: integer
  campaignId: string | null
  createdAt: date-time
}
```

</details>

### `PUT /stormwatch/pause`

Emergency pause. Also pauses running StormWatch campaigns. Client: `api.storm.setPaused`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  paused: boolean
}

// output
{
  paused: boolean
  pausedAt: date-time | null
  spentThisMonthCents: integer
  events: Array<{
      id: string
      hazard: "hail" | "severe_thunderstorm" | "high_wind" | "tornado" | "extreme_heat" | "freeze" | "heavy_rain" | "flood" | "snowstorm"
      evidence: "forecast" | "watch" | "warning" | "observed_report" | "confirmed_damage"
      title: string
      description: string
      areas: Array<{ … }>
      source: string
      startsAt: date-time
      endsAt: date-time
      isActive: boolean
    }>
  triggers: Array<{
      id: string
      name: string
      enabled: boolean
      hazards: Array<"hail" | "severe_thunderstorm" | "high_wind" | "tornado" | "extreme_heat" | "freeze" | "heavy_rain" | "flood" | "snowstorm">
      minimumEvidence: "forecast" | "watch" | "warning" | "observed_report" | "confirmed_damage"
      areas: Array<{ … }>
      creativeId: string
      dailyBudgetCents: integer
      eventBudgetCapCents: integer
      monthlyBudgetCapCents: integer
      durationDays: integer
      activation: "manual" | "automatic"
      automaticConsentAt: date-time | null
    }>
  matches: Array<{
      id: string
      triggerId: string
      triggerName: string
      event: { … }
      status: "awaiting_approval" | "approved" | "declined" | "expired" | "blocked_by_pause"
      proposedBudgetCents: integer
      campaignId: string | null
      createdAt: date-time
    }>
  historyAvailable: boolean
  feedUpdatedAt: date-time
}
```

</details>

## leads

### `GET /leads`

All leads, newest first. Client: `api.leads.list`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
Array<{
    id: string
    name: string
    phone: string
    email: string,null
    city: string
    zip: string
    service: string
    channel: "call" | "form"
    campaignId: string | null
    campaignName: string,null
    attribution: {
      confidence: "verified" | "likely" | "possible" | "unknown"
      reason: string
    }
    status: "new" | "contacted" | "qualified" | "booked" | "won" | "lost"
    estimatedValueCents: integer | null
    revenueCents: integer | null
    appointmentAt: date-time | null
    followUpAt: date-time | null
    lostReason: string,null
    createdAt: date-time
    activity: Array<{ … }>
  }>
```

</details>

### `PATCH /leads/:id`

Update status, value, appointment or follow-up. Status changes append activity. Client: `api.leads.update`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  status?: "new" | "contacted" | "qualified" | "booked" | "won" | "lost"
  estimatedValueCents?: integer | null
  revenueCents?: integer | null
  appointmentAt?: date-time | null
  followUpAt?: date-time | null
  lostReason?: string | null
}

// output
{
  id: string
  name: string
  phone: string
  email: string,null
  city: string
  zip: string
  service: string
  channel: "call" | "form"
  campaignId: string | null
  campaignName: string,null
  attribution: {
    confidence: "verified" | "likely" | "possible" | "unknown"
    reason: string
  }
  status: "new" | "contacted" | "qualified" | "booked" | "won" | "lost"
  estimatedValueCents: integer | null
  revenueCents: integer | null
  appointmentAt: date-time | null
  followUpAt: date-time | null
  lostReason: string,null
  createdAt: date-time
  activity: Array<{
      id: string
      kind: "call" | "form" | "note" | "status" | "appointment"
      body: string
      at: date-time
      callDurationSec: integer | null
      callOutcome: "answered" | "missed" | "voicemail" | null
    }>
}
```

</details>

### `POST /leads/:id/notes`

Add a customer note. Client: `api.leads.addNote`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  body: string
}

// output
{
  id: string
  name: string
  phone: string
  email: string,null
  city: string
  zip: string
  service: string
  channel: "call" | "form"
  campaignId: string | null
  campaignName: string,null
  attribution: {
    confidence: "verified" | "likely" | "possible" | "unknown"
    reason: string
  }
  status: "new" | "contacted" | "qualified" | "booked" | "won" | "lost"
  estimatedValueCents: integer | null
  revenueCents: integer | null
  appointmentAt: date-time | null
  followUpAt: date-time | null
  lostReason: string,null
  createdAt: date-time
  activity: Array<{
      id: string
      kind: "call" | "form" | "note" | "status" | "appointment"
      body: string
      at: date-time
      callDurationSec: integer | null
      callOutcome: "answered" | "missed" | "voicemail" | null
    }>
}
```

</details>

## billing

### `GET /billing`

Subscription, limits, invoices and transactions. Client: `api.billing.get`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  subscription: {
    planId: string
    status: "trialing" | "active" | "past_due" | "canceled"
    renewsAt: date
    cancelAtPeriodEnd: boolean
  }
  plans: Array<{
      id: string
      name: string
      monthlyCents: integer
      platformFeePercent: number
      includedCommercials: integer
      stormWatch: boolean
      features: Array<string>
    }>
  paymentMethods: Array<{
      id: string
      brand: string
      last4: string
      expMonth: integer
      expYear: integer
      isDefault: boolean
    }>
  invoices: Array<{
      id: string
      number: string
      periodStart: date
      periodEnd: date
      issuedAt: date
      status: "open" | "paid" | "past_due" | "void"
      lines: Array<{ … }>
      totalCents: integer
    }>
  transactions: Array<{
      id: string
      date: date
      kind: "subscription" | "media" | "platform_fee" | "production" | "credit"
      description: string
      amountCents: integer
      status: "pending" | "paid" | "failed" | "refunded"
      invoiceId: string | null
    }>
  limits: {
    monthlyMediaCapCents: integer
    alertAtPercent: integer
    pauseAtCap: boolean
  }
  monthToDate: {
    mediaCents: integer
    platformFeeCents: integer
    productionCents: integer
    subscriptionCents: integer
  }
  asOf: date-time
}
```

</details>

### `POST /billing/plan`

Switch subscription plan. Client: `api.billing.changePlan`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  planId: string
}

// output
{
  subscription: {
    planId: string
    status: "trialing" | "active" | "past_due" | "canceled"
    renewsAt: date
    cancelAtPeriodEnd: boolean
  }
  plans: Array<{
      id: string
      name: string
      monthlyCents: integer
      platformFeePercent: number
      includedCommercials: integer
      stormWatch: boolean
      features: Array<string>
    }>
  paymentMethods: Array<{
      id: string
      brand: string
      last4: string
      expMonth: integer
      expYear: integer
      isDefault: boolean
    }>
  invoices: Array<{
      id: string
      number: string
      periodStart: date
      periodEnd: date
      issuedAt: date
      status: "open" | "paid" | "past_due" | "void"
      lines: Array<{ … }>
      totalCents: integer
    }>
  transactions: Array<{
      id: string
      date: date
      kind: "subscription" | "media" | "platform_fee" | "production" | "credit"
      description: string
      amountCents: integer
      status: "pending" | "paid" | "failed" | "refunded"
      invoiceId: string | null
    }>
  limits: {
    monthlyMediaCapCents: integer
    alertAtPercent: integer
    pauseAtCap: boolean
  }
  monthToDate: {
    mediaCents: integer
    platformFeeCents: integer
    productionCents: integer
    subscriptionCents: integer
  }
  asOf: date-time
}
```

</details>

### `POST /billing/cancellation`

Schedule or undo cancellation at period end. Client: `api.billing.setCancellation`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  cancel: boolean
}

// output
{
  subscription: {
    planId: string
    status: "trialing" | "active" | "past_due" | "canceled"
    renewsAt: date
    cancelAtPeriodEnd: boolean
  }
  plans: Array<{
      id: string
      name: string
      monthlyCents: integer
      platformFeePercent: number
      includedCommercials: integer
      stormWatch: boolean
      features: Array<string>
    }>
  paymentMethods: Array<{
      id: string
      brand: string
      last4: string
      expMonth: integer
      expYear: integer
      isDefault: boolean
    }>
  invoices: Array<{
      id: string
      number: string
      periodStart: date
      periodEnd: date
      issuedAt: date
      status: "open" | "paid" | "past_due" | "void"
      lines: Array<{ … }>
      totalCents: integer
    }>
  transactions: Array<{
      id: string
      date: date
      kind: "subscription" | "media" | "platform_fee" | "production" | "credit"
      description: string
      amountCents: integer
      status: "pending" | "paid" | "failed" | "refunded"
      invoiceId: string | null
    }>
  limits: {
    monthlyMediaCapCents: integer
    alertAtPercent: integer
    pauseAtCap: boolean
  }
  monthToDate: {
    mediaCents: integer
    platformFeeCents: integer
    productionCents: integer
    subscriptionCents: integer
  }
  asOf: date-time
}
```

</details>

### `PUT /billing/limits`

Change spending limits. Enforced server-side. Client: `api.billing.updateLimits`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  monthlyMediaCapCents: integer
  alertAtPercent: integer
  pauseAtCap: boolean
}

// output
{
  subscription: {
    planId: string
    status: "trialing" | "active" | "past_due" | "canceled"
    renewsAt: date
    cancelAtPeriodEnd: boolean
  }
  plans: Array<{
      id: string
      name: string
      monthlyCents: integer
      platformFeePercent: number
      includedCommercials: integer
      stormWatch: boolean
      features: Array<string>
    }>
  paymentMethods: Array<{
      id: string
      brand: string
      last4: string
      expMonth: integer
      expYear: integer
      isDefault: boolean
    }>
  invoices: Array<{
      id: string
      number: string
      periodStart: date
      periodEnd: date
      issuedAt: date
      status: "open" | "paid" | "past_due" | "void"
      lines: Array<{ … }>
      totalCents: integer
    }>
  transactions: Array<{
      id: string
      date: date
      kind: "subscription" | "media" | "platform_fee" | "production" | "credit"
      description: string
      amountCents: integer
      status: "pending" | "paid" | "failed" | "refunded"
      invoiceId: string | null
    }>
  limits: {
    monthlyMediaCapCents: integer
    alertAtPercent: integer
    pauseAtCap: boolean
  }
  monthToDate: {
    mediaCents: integer
    platformFeeCents: integer
    productionCents: integer
    subscriptionCents: integer
  }
  asOf: date-time
}
```

</details>

### `POST /billing/payment-methods`

Start a hosted payment setup. Card numbers never touch ContractorTV. Null url means it was added directly (demo only). Client: `api.billing.addPaymentMethod`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  hostedUrl: string,null
}
```

</details>

### `POST /billing/payment-methods/:id/default`

Choose the default card. Client: `api.billing.setDefaultMethod`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  subscription: {
    planId: string
    status: "trialing" | "active" | "past_due" | "canceled"
    renewsAt: date
    cancelAtPeriodEnd: boolean
  }
  plans: Array<{
      id: string
      name: string
      monthlyCents: integer
      platformFeePercent: number
      includedCommercials: integer
      stormWatch: boolean
      features: Array<string>
    }>
  paymentMethods: Array<{
      id: string
      brand: string
      last4: string
      expMonth: integer
      expYear: integer
      isDefault: boolean
    }>
  invoices: Array<{
      id: string
      number: string
      periodStart: date
      periodEnd: date
      issuedAt: date
      status: "open" | "paid" | "past_due" | "void"
      lines: Array<{ … }>
      totalCents: integer
    }>
  transactions: Array<{
      id: string
      date: date
      kind: "subscription" | "media" | "platform_fee" | "production" | "credit"
      description: string
      amountCents: integer
      status: "pending" | "paid" | "failed" | "refunded"
      invoiceId: string | null
    }>
  limits: {
    monthlyMediaCapCents: integer
    alertAtPercent: integer
    pauseAtCap: boolean
  }
  monthToDate: {
    mediaCents: integer
    platformFeeCents: integer
    productionCents: integer
    subscriptionCents: integer
  }
  asOf: date-time
}
```

</details>

### `DELETE /billing/payment-methods/:id`

Remove a card. The default card cannot be removed. Client: `api.billing.removeMethod`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  subscription: {
    planId: string
    status: "trialing" | "active" | "past_due" | "canceled"
    renewsAt: date
    cancelAtPeriodEnd: boolean
  }
  plans: Array<{
      id: string
      name: string
      monthlyCents: integer
      platformFeePercent: number
      includedCommercials: integer
      stormWatch: boolean
      features: Array<string>
    }>
  paymentMethods: Array<{
      id: string
      brand: string
      last4: string
      expMonth: integer
      expYear: integer
      isDefault: boolean
    }>
  invoices: Array<{
      id: string
      number: string
      periodStart: date
      periodEnd: date
      issuedAt: date
      status: "open" | "paid" | "past_due" | "void"
      lines: Array<{ … }>
      totalCents: integer
    }>
  transactions: Array<{
      id: string
      date: date
      kind: "subscription" | "media" | "platform_fee" | "production" | "credit"
      description: string
      amountCents: integer
      status: "pending" | "paid" | "failed" | "refunded"
      invoiceId: string | null
    }>
  limits: {
    monthlyMediaCapCents: integer
    alertAtPercent: integer
    pauseAtCap: boolean
  }
  monthToDate: {
    mediaCents: integer
    platformFeeCents: integer
    productionCents: integer
    subscriptionCents: integer
  }
  asOf: date-time
}
```

</details>

## admin

### `GET /admin/overview`

Everything the admin portal lists. Split and paginate when volume demands. Client: `api.admin.overview`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
none

// output
{
  customers: Array<{
      id: string
      businessName: string
      industry: "roofing" | "hvac" | "plumbing" | "electrical" | "general" | "landscaping" | "restoration" | "solar" | "windows_doors" | "remodeling" | "pest_control" | "concrete"
      location: string
      ownerEmail: string
      planName: string
      status: "trialing" | "active" | "past_due" | "suspended"
      mediaSpendMtdCents: integer
      joinedAt: date
    }>
  campaignReviews: Array<{
      id: string
      customerName: string
      submittedAt: date-time
      campaign: { … }
    }>
  creativeReviews: Array<{
      id: string
      customerName: string
      submittedAt: date-time
      creative: { … }
    }>
  providers: Array<{
      provider: { … }
      lastSyncAt: date-time | null
      latencyMs: number,null
      errorRatePercent: number,null
      message: string
    }>
  reconciliation: Array<{
      id: string
      month: string
      providerName: string
      billedToCustomersCents: integer
      providerInvoicedCents: integer
      varianceCents: integer
      status: "matched" | "variance" | "awaiting_invoice" | "resolved"
    }>
  revenue: Array<{
      month: string
      subscriptionCents: integer
      platformFeeCents: integer
      productionCents: integer
      costCents: integer
    }>
  jobs: Array<{
      id: string
      type: "creative_render" | "provider_submit" | "report_sync" | "weather_poll" | "invoice_sync"
      customerName: string,null
      error: string
      attempts: integer
      status: "failed" | "retrying" | "resolved"
      failedAt: date-time
    }>
  weather: Array<{
      id: string
      customerName: string
      triggerName: string
      eventTitle: string
      mode: "manual" | "automatic"
      outcome: "awaiting_approval" | "activated" | "declined" | "blocked_by_cap" | "blocked_by_pause"
      budgetCents: integer
      at: date-time
    }>
  automationHalted: boolean
  tickets: Array<{
      id: string
      customerName: string
      subject: string
      message: string
      priority: "low" | "normal" | "high"
      status: "open" | "waiting" | "resolved"
      replies: Array<{ … }>
      createdAt: date-time
    }>
  audit: Array<{
      id: string
      actor: string
      action: string
      target: string
      at: date-time
    }>
  flags: Array<{
      key: string
      description: string
      enabled: boolean
      audience: "internal" | "beta" | "everyone"
    }>
}
```

</details>

### `POST /admin/campaign-reviews/:id`

Approve, return or reject a campaign. Approval submits to the provider; it does not make it live. Client: `api.admin.decideCampaign`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  decision: "approve" | "request_changes" | "reject"
  note?: string
}

// output
{
  ok: true
}
```

</details>

### `POST /admin/creative-reviews/:id`

Approve, return or reject a commercial. Client: `api.admin.decideCreative`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  decision: "approve" | "request_changes" | "reject"
  note?: string
}

// output
{
  ok: true
}
```

</details>

### `POST /admin/customers/:id/status`

Suspend or reactivate a customer. Client: `api.admin.setCustomerStatus`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  status: "active" | "suspended"
}

// output
{
  ok: true
}
```

</details>

### `POST /admin/reconciliation/:id/resolve`

Mark a variance resolved with an explanation. Client: `api.admin.resolveReconciliation`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  note: string
}

// output
{
  ok: true
}
```

</details>

### `POST /admin/jobs/:id/retry`

Retry a failed job. Client: `api.admin.retryJob`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
}

// output
{
  ok: true
}
```

</details>

### `PUT /admin/weather/halt`

Platform-wide StormWatch kill switch. Client: `api.admin.haltAutomation`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  halted: boolean
}

// output
{
  ok: true
}
```

</details>

### `POST /admin/tickets/:id/replies`

Reply to a support request, optionally resolving it. Client: `api.admin.replyTicket`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  id: string
  body: string
  resolve: boolean
}

// output
{
  ok: true
}
```

</details>

### `PUT /admin/flags/:key`

Turn a feature flag on or off. Client: `api.admin.setFlag`. Access: `admin`.

<details><summary>Input and output</summary>

```ts
// input
{
  key: string
  enabled: boolean
}

// output
{
  ok: true
}
```

</details>

## support

### `POST /support-requests`

Contact support from inside the app. Client: `api.support.create`. Access: `member`.

<details><summary>Input and output</summary>

```ts
// input
{
  subject: string
  message: string
}

// output
{
  id: string
  createdAt: date-time
}
```

</details>
