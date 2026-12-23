# Integrations

**Nothing here is connected.** No partnership, inventory access or vendor agreement exists. Candidates are starting points for evaluation, not endorsements.

| Need                             | Used by              | Candidates to evaluate                                   | Blocks launch?                                                                                    |
| -------------------------------- | -------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| CTV buying (DSP or reseller API) | Campaigns, reporting | Programmatic DSPs with self-serve or reseller terms      | **Yes.** Start here: it has the longest lead time and sets minimums, targeting and creative rules |
| Auth and Postgres                | Everything           | Supabase                                                 | Yes                                                                                               |
| Payments                         | Billing              | Stripe Billing with hosted setup                         | Yes                                                                                               |
| Call tracking                    | Leads, attribution   | Programmable voice providers                             | Yes, for lead claims                                                                              |
| Video render                     | Studio               | FFmpeg or Remotion in the worker                         | Yes                                                                                               |
| Script generation                | Studio               | An LLM API, called server-side with claim guardrails     | No. Templates work without it                                                                     |
| Voice                            | Studio               | Text-to-speech API with commercial broadcast rights      | Yes, for AI commercials                                                                           |
| Music                            | Studio               | Library licensed for **broadcast and CTV**, not just web | Yes, for AI commercials                                                                           |
| Weather alerts                   | StormWatch           | US National Weather Service API (public, free)           | No                                                                                                |
| Storm reports and damage         | StormWatch           | NOAA storm reports; commercial hail data                 | No                                                                                                |
| Maps                             | Targeting            | Mapbox GL. The SVG map works without it                  | No                                                                                                |
| Email and SMS                    | Notifications        | Any transactional provider. SMS needs TCPA consent       | Yes, for email                                                                                    |

## Frontend variables

| Variable                   | Default                 | Notes                                                                     |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_MODE`     | `mock`                  | `http` uses the real backend                                              |
| `NEXT_PUBLIC_API_BASE_URL` | `/api/v1`               | Same origin is recommended, for cookies                                   |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | empty                   | A **public** `pk.` token restricted to your domains. Never an `sk.` token |
| `NEXT_PUBLIC_SITE_URL`     | `http://localhost:3000` | Used for canonical and social URLs                                        |

Anything named `NEXT_PUBLIC_` is visible to every visitor. All other credentials belong to the backend.

## Data in the demo

| Data                                              | Origin                                                                                        |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| County shapes                                     | Real. US Census, through the `us-atlas` package                                               |
| ZIP centers                                       | Real. `zipcodes` package                                                                      |
| ZIP shapes                                        | **Approximate**, computed around the centers. Replace with Census ZCTA or provider boundaries |
| Households, performance, leads, storms, providers | Invented                                                                                      |
