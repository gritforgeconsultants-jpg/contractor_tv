import { z } from "zod";
import * as account from "./account";
import * as admin from "./admin";
import * as analytics from "./analytics";
import * as billing from "./billing";
import * as campaign from "./campaign";
import { ById, Id, IsoDateTime, Ok } from "./common";
import * as creative from "./creative";
import * as geo from "./geo";
import * as lead from "./lead";
import * as weather from "./weather";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export interface Endpoint<I extends z.ZodType = z.ZodType, O extends z.ZodType = z.ZodType> {
  method: Method;
  /** `:name` segments are filled from input. GET/DELETE inputs left over go in the query string, others in a JSON body. */
  path: string;
  summary: string;
  auth: "public" | "member" | "admin";
  input: I;
  output: O;
}
function endpoint<I extends z.ZodType, O extends z.ZodType>(e: Endpoint<I, O>): Endpoint<I, O> {
  return e;
}
const None = z.void();
const m = "member" as const;
const a = "admin" as const;

/**
 * The single source of truth for every frontend-to-backend interaction.
 * Types, the HTTP client, the mock client, runtime validation and docs/API_CONTRACTS.md all derive from it.
 */
export const api = {
  auth: {
    session: endpoint({
      method: "GET",
      path: "/auth/session",
      auth: "public",
      summary: "Current session, or null when signed out",
      input: None,
      output: account.Session.nullable(),
    }),
    login: endpoint({
      method: "POST",
      path: "/auth/login",
      auth: "public",
      summary: "Sign in. Sets an HttpOnly session cookie",
      input: account.LoginInput,
      output: account.Session,
    }),
    signup: endpoint({
      method: "POST",
      path: "/auth/signup",
      auth: "public",
      summary: "Create a user and their first account",
      input: account.SignupInput,
      output: account.Session,
    }),
    demoLogin: endpoint({
      method: "POST",
      path: "/auth/demo",
      auth: "public",
      summary: "Open the demo as a contractor or administrator. Return 404 in production",
      input: z.object({ as: z.enum(["contractor", "admin"]) }),
      output: account.Session,
    }),
    logout: endpoint({
      method: "POST",
      path: "/auth/logout",
      auth: "public",
      summary: "End the session",
      input: None,
      output: Ok,
    }),
    requestPasswordReset: endpoint({
      method: "POST",
      path: "/auth/password-reset",
      auth: "public",
      summary: "Email a reset link. Always returns ok, to avoid revealing which emails exist",
      input: z.object({ email: z.email("Enter a valid email address") }),
      output: Ok,
    }),
  },
  marketing: {
    requestDemo: endpoint({
      method: "POST",
      path: "/demo-requests",
      auth: "public",
      summary: "Book a sales demo. Rate limit by IP",
      input: account.DemoRequestInput,
      output: Ok,
    }),
  },
  onboarding: {
    get: endpoint({
      method: "GET",
      path: "/onboarding",
      auth: m,
      summary: "Saved onboarding answers",
      input: None,
      output: account.OnboardingDraft,
    }),
    save: endpoint({
      method: "PUT",
      path: "/onboarding",
      auth: m,
      summary: "Autosave onboarding answers",
      input: account.OnboardingDraft.omit({ updatedAt: true }),
      output: account.OnboardingDraft,
    }),
    complete: endpoint({
      method: "POST",
      path: "/onboarding/complete",
      auth: m,
      summary: "Validate everything and create the business profile",
      input: account.BusinessProfile,
      output: account.BusinessProfile,
    }),
  },
  business: {
    get: endpoint({
      method: "GET",
      path: "/business",
      auth: m,
      summary: "Business profile for the active account",
      input: None,
      output: account.BusinessProfile,
    }),
    update: endpoint({
      method: "PUT",
      path: "/business",
      auth: m,
      summary: "Replace the business profile",
      input: account.BusinessProfile,
      output: account.BusinessProfile,
    }),
    team: endpoint({
      method: "GET",
      path: "/business/team",
      auth: m,
      summary: "Team members and pending invitations",
      input: None,
      output: z.array(account.TeamMember),
    }),
    invite: endpoint({
      method: "POST",
      path: "/business/team",
      auth: m,
      summary: "Invite a teammate. Owner only",
      input: account.InviteInput,
      output: account.TeamMember,
    }),
    removeMember: endpoint({
      method: "DELETE",
      path: "/business/team/:id",
      auth: m,
      summary: "Remove a teammate or invitation. The owner cannot be removed",
      input: ById,
      output: Ok,
    }),
  },
  geo: {
    search: endpoint({
      method: "GET",
      path: "/geo/search",
      auth: m,
      summary: "Find ZIP codes, cities and counties",
      input: z.object({ query: z.string(), type: z.enum(["zip", "city", "county"]).optional() }),
      output: z.array(geo.GeoLocation),
    }),
    summarize: endpoint({
      method: "POST",
      path: "/geo/summary",
      auth: m,
      summary: "De-duplicated totals for a set of areas",
      input: z.object({ include: z.array(geo.TargetArea), exclude: z.array(geo.TargetArea) }),
      output: geo.AreaSummary,
    }),
    territories: endpoint({
      method: "GET",
      path: "/territories",
      auth: m,
      summary: "Saved territories",
      input: None,
      output: z.array(geo.Territory),
    }),
    saveTerritory: endpoint({
      method: "POST",
      path: "/territories",
      auth: m,
      summary: "Save a reusable territory",
      input: geo.Territory.omit({ id: true }),
      output: geo.Territory,
    }),
    deleteTerritory: endpoint({
      method: "DELETE",
      path: "/territories/:id",
      auth: m,
      summary: "Delete a saved territory",
      input: ById,
      output: Ok,
    }),
  },
  providers: {
    list: endpoint({
      method: "GET",
      path: "/providers",
      auth: m,
      summary: "Advertising providers this account may use, with capabilities",
      input: None,
      output: z.array(campaign.AdProvider),
    }),
    audiences: endpoint({
      method: "GET",
      path: "/providers/:providerId/audiences",
      auth: m,
      summary: "Provider-approved audiences",
      input: z.object({ providerId: Id }),
      output: z.array(campaign.Audience),
    }),
  },
  dashboard: {
    get: endpoint({
      method: "GET",
      path: "/dashboard",
      auth: m,
      summary: "Account performance for a date range",
      input: analytics.DateRange,
      output: analytics.Dashboard,
    }),
  },
  campaigns: {
    list: endpoint({
      method: "GET",
      path: "/campaigns",
      auth: m,
      summary: "All campaigns, newest first",
      input: None,
      output: z.array(campaign.Campaign),
    }),
    get: endpoint({
      method: "GET",
      path: "/campaigns/:id",
      auth: m,
      summary: "One campaign",
      input: ById,
      output: campaign.Campaign,
    }),
    drafts: endpoint({
      method: "GET",
      path: "/campaign-drafts",
      auth: m,
      summary: "Unfinished campaigns",
      input: None,
      output: z.array(campaign.CampaignDraft),
    }),
    getDraft: endpoint({
      method: "GET",
      path: "/campaign-drafts/:id",
      auth: m,
      summary: "One draft",
      input: ById,
      output: campaign.CampaignDraft,
    }),
    createDraft: endpoint({
      method: "POST",
      path: "/campaign-drafts",
      auth: m,
      summary: "Start a draft, prefilled from the business profile",
      input: z.object({ creativeId: Id.optional(), fromCampaignId: Id.optional() }),
      output: campaign.CampaignDraft,
    }),
    saveDraft: endpoint({
      method: "PUT",
      path: "/campaign-drafts/:id",
      auth: m,
      summary: "Autosave a draft",
      input: campaign.CampaignDraft.omit({ updatedAt: true }),
      output: campaign.CampaignDraft,
    }),
    deleteDraft: endpoint({
      method: "DELETE",
      path: "/campaign-drafts/:id",
      auth: m,
      summary: "Discard a draft",
      input: ById,
      output: Ok,
    }),
    quote: endpoint({
      method: "POST",
      path: "/campaigns/quote",
      auth: m,
      summary: "Price and forecast a configuration. Authoritative for all fees",
      input: campaign.QuoteInput,
      output: campaign.CampaignQuote,
    }),
    submit: endpoint({
      method: "POST",
      path: "/campaigns",
      auth: m,
      summary: "Submit a draft for review. Idempotent per draftId",
      input: campaign.SubmitCampaignInput,
      output: campaign.Campaign,
    }),
    pause: endpoint({
      method: "POST",
      path: "/campaigns/:id/pause",
      auth: m,
      summary: "Ask the provider to pause",
      input: ById,
      output: campaign.Campaign,
    }),
    resume: endpoint({
      method: "POST",
      path: "/campaigns/:id/resume",
      auth: m,
      summary: "Ask the provider to resume",
      input: ById,
      output: campaign.Campaign,
    }),
  },
  assets: {
    list: endpoint({
      method: "GET",
      path: "/assets",
      auth: m,
      summary: "Uploaded photos, videos and logos",
      input: None,
      output: z.array(creative.Asset),
    }),
    createUpload: endpoint({
      method: "POST",
      path: "/assets",
      auth: m,
      summary: "Reserve an asset and get a signed upload URL. PUT the bytes there, then call complete",
      input: creative.CreateUploadInput,
      output: z.object({ asset: creative.Asset, uploadUrl: z.string() }),
    }),
    completeUpload: endpoint({
      method: "POST",
      path: "/assets/:id/complete",
      auth: m,
      summary: "Verify the uploaded bytes (sniff type, scan) and mark ready",
      input: ById,
      output: creative.Asset,
    }),
    remove: endpoint({
      method: "DELETE",
      path: "/assets/:id",
      auth: m,
      summary: "Delete an asset. `conflict` if a submitted commercial uses it",
      input: ById,
      output: Ok,
    }),
  },
  creatives: {
    list: endpoint({
      method: "GET",
      path: "/creatives",
      auth: m,
      summary: "All commercials",
      input: None,
      output: z.array(creative.Creative),
    }),
    get: endpoint({
      method: "GET",
      path: "/creatives/:id",
      auth: m,
      summary: "One commercial. Poll while queued or rendering",
      input: ById,
      output: creative.Creative,
    }),
    templates: endpoint({
      method: "GET",
      path: "/creative-templates",
      auth: m,
      summary: "Industry templates",
      input: None,
      output: z.array(creative.CreativeTemplate),
    }),
    voices: endpoint({
      method: "GET",
      path: "/creative-voices",
      auth: m,
      summary: "Voices and licensed music",
      input: None,
      output: z.object({ voices: z.array(creative.VoiceOption), music: z.array(creative.MusicOption) }),
    }),
    create: endpoint({
      method: "POST",
      path: "/creatives",
      auth: m,
      summary: "Create from AI, a template or an uploaded video",
      input: creative.CreateCreativeInput,
      output: creative.Creative,
    }),
    save: endpoint({
      method: "PUT",
      path: "/creatives/:id",
      auth: m,
      summary:
        "Save edits. `conflict` when queued, rendering or approved: approved commercials are locked, so duplicate instead",
      input: creative.Creative,
      output: creative.Creative,
    }),
    generateScript: endpoint({
      method: "POST",
      path: "/creatives/:creativeId/script",
      auth: m,
      summary: "Generate voiceover and on-screen text per scene. Must not invent claims, licenses or offers",
      input: creative.GenerateScriptInput,
      output: z.object({ scenes: z.array(creative.Scene) }),
    }),
    requestRender: endpoint({
      method: "POST",
      path: "/creatives/:id/render",
      auth: m,
      summary: "Queue a broadcast render",
      input: ById,
      output: creative.Creative,
    }),
    approve: endpoint({
      method: "POST",
      path: "/creatives/:id/approve",
      auth: m,
      summary: "Customer approves the rendered commercial",
      input: ById,
      output: creative.Creative,
    }),
    reject: endpoint({
      method: "POST",
      path: "/creatives/:id/reject",
      auth: m,
      summary: "Customer rejects the render",
      input: z.object({ id: Id, reason: z.string().trim().min(5, "Say what should change").max(500) }),
      output: creative.Creative,
    }),
    duplicate: endpoint({
      method: "POST",
      path: "/creatives/:id/duplicate",
      auth: m,
      summary: "Copy into a new draft",
      input: ById,
      output: creative.Creative,
    }),
  },
  storm: {
    get: endpoint({
      method: "GET",
      path: "/stormwatch",
      auth: m,
      summary: "Alerts, triggers, matches and pause state",
      input: None,
      output: weather.StormWatchState,
    }),
    saveTrigger: endpoint({
      method: "PUT",
      path: "/stormwatch/triggers",
      auth: m,
      summary: "Create or replace a trigger. Record consent for automatic activation",
      input: weather.SaveTriggerInput,
      output: weather.StormTrigger,
    }),
    deleteTrigger: endpoint({
      method: "DELETE",
      path: "/stormwatch/triggers/:id",
      auth: m,
      summary: "Delete a trigger",
      input: ById,
      output: Ok,
    }),
    decideMatch: endpoint({
      method: "POST",
      path: "/stormwatch/matches/:id/decision",
      auth: m,
      summary: "Approve or decline a proposed activation",
      input: z.object({ id: Id, approve: z.boolean() }),
      output: weather.TriggerMatch,
    }),
    setPaused: endpoint({
      method: "PUT",
      path: "/stormwatch/pause",
      auth: m,
      summary: "Emergency pause. Also pauses running StormWatch campaigns",
      input: z.object({ paused: z.boolean() }),
      output: weather.StormWatchState,
    }),
  },
  leads: {
    list: endpoint({
      method: "GET",
      path: "/leads",
      auth: m,
      summary: "All leads, newest first",
      input: None,
      output: z.array(lead.Lead),
    }),
    update: endpoint({
      method: "PATCH",
      path: "/leads/:id",
      auth: m,
      summary: "Update status, value, appointment or follow-up. Status changes append activity",
      input: lead.UpdateLeadInput,
      output: lead.Lead,
    }),
    addNote: endpoint({
      method: "POST",
      path: "/leads/:id/notes",
      auth: m,
      summary: "Add a customer note",
      input: z.object({ id: Id, body: z.string().trim().min(1, "Write a note first").max(2000) }),
      output: lead.Lead,
    }),
  },
  billing: {
    get: endpoint({
      method: "GET",
      path: "/billing",
      auth: m,
      summary: "Subscription, limits, invoices and transactions",
      input: None,
      output: billing.BillingOverview,
    }),
    changePlan: endpoint({
      method: "POST",
      path: "/billing/plan",
      auth: m,
      summary: "Switch subscription plan",
      input: z.object({ planId: Id }),
      output: billing.BillingOverview,
    }),
    setCancellation: endpoint({
      method: "POST",
      path: "/billing/cancellation",
      auth: m,
      summary: "Schedule or undo cancellation at period end",
      input: z.object({ cancel: z.boolean() }),
      output: billing.BillingOverview,
    }),
    updateLimits: endpoint({
      method: "PUT",
      path: "/billing/limits",
      auth: m,
      summary: "Change spending limits. Enforced server-side",
      input: billing.SpendingLimits,
      output: billing.BillingOverview,
    }),
    addPaymentMethod: endpoint({
      method: "POST",
      path: "/billing/payment-methods",
      auth: m,
      summary:
        "Start a hosted payment setup. Card numbers never touch ContractorTV. Null url means it was added directly (demo only)",
      input: None,
      output: z.object({ hostedUrl: z.string().nullable() }),
    }),
    setDefaultMethod: endpoint({
      method: "POST",
      path: "/billing/payment-methods/:id/default",
      auth: m,
      summary: "Choose the default card",
      input: ById,
      output: billing.BillingOverview,
    }),
    removeMethod: endpoint({
      method: "DELETE",
      path: "/billing/payment-methods/:id",
      auth: m,
      summary: "Remove a card. The default card cannot be removed",
      input: ById,
      output: billing.BillingOverview,
    }),
  },
  admin: {
    overview: endpoint({
      method: "GET",
      path: "/admin/overview",
      auth: a,
      summary: "Everything the admin portal lists. Split and paginate when volume demands",
      input: None,
      output: admin.AdminOverview,
    }),
    decideCampaign: endpoint({
      method: "POST",
      path: "/admin/campaign-reviews/:id",
      auth: a,
      summary:
        "Approve, return or reject a campaign. Approval submits to the provider; it does not make it live",
      input: admin.ReviewDecision,
      output: Ok,
    }),
    decideCreative: endpoint({
      method: "POST",
      path: "/admin/creative-reviews/:id",
      auth: a,
      summary: "Approve, return or reject a commercial",
      input: admin.ReviewDecision,
      output: Ok,
    }),
    setCustomerStatus: endpoint({
      method: "POST",
      path: "/admin/customers/:id/status",
      auth: a,
      summary: "Suspend or reactivate a customer",
      input: z.object({ id: Id, status: z.enum(["active", "suspended"]) }),
      output: Ok,
    }),
    resolveReconciliation: endpoint({
      method: "POST",
      path: "/admin/reconciliation/:id/resolve",
      auth: a,
      summary: "Mark a variance resolved with an explanation",
      input: z.object({ id: Id, note: z.string().trim().min(5, "Explain how this was resolved").max(500) }),
      output: Ok,
    }),
    retryJob: endpoint({
      method: "POST",
      path: "/admin/jobs/:id/retry",
      auth: a,
      summary: "Retry a failed job",
      input: ById,
      output: Ok,
    }),
    haltAutomation: endpoint({
      method: "PUT",
      path: "/admin/weather/halt",
      auth: a,
      summary: "Platform-wide StormWatch kill switch",
      input: z.object({ halted: z.boolean() }),
      output: Ok,
    }),
    replyTicket: endpoint({
      method: "POST",
      path: "/admin/tickets/:id/replies",
      auth: a,
      summary: "Reply to a support request, optionally resolving it",
      input: z.object({
        id: Id,
        body: z.string().trim().min(1, "Write a reply first").max(4000),
        resolve: z.boolean(),
      }),
      output: Ok,
    }),
    setFlag: endpoint({
      method: "PUT",
      path: "/admin/flags/:key",
      auth: a,
      summary: "Turn a feature flag on or off",
      input: z.object({ key: z.string(), enabled: z.boolean() }),
      output: Ok,
    }),
  },
  support: {
    create: endpoint({
      method: "POST",
      path: "/support-requests",
      auth: m,
      summary: "Contact support from inside the app",
      input: z.object({
        subject: z.string().trim().min(3, "Add a subject").max(120),
        message: z.string().trim().min(10, "Tell us a little more").max(4000),
      }),
      output: z.object({ id: Id, createdAt: IsoDateTime }),
    }),
  },
} as const;

export type Api = typeof api;
type Fn<E> =
  E extends Endpoint<infer I, infer O>
    ? z.input<I> extends void
      ? () => Promise<z.output<O>>
      : (input: z.input<I>) => Promise<z.output<O>>
    : never;
/** The interface every adapter implements. The UI depends on this and nothing else. */
export type ApiClient = { [G in keyof Api]: { [K in keyof Api[G]]: Fn<Api[G][K]> } };
