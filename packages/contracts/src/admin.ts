import { z } from "zod";
import { Cents, Id, Industry, IsoDate, IsoDateTime, SignedCents } from "./common";
import { AdProvider, Campaign } from "./campaign";
import { Creative } from "./creative";

export const AdminCustomer = z.object({
  id: Id,
  businessName: z.string(),
  industry: Industry,
  location: z.string(),
  ownerEmail: z.string(),
  planName: z.string(),
  status: z.enum(["trialing", "active", "past_due", "suspended"]),
  mediaSpendMtdCents: Cents,
  joinedAt: IsoDate,
});
export type AdminCustomer = z.infer<typeof AdminCustomer>;

export const CampaignReview = z.object({
  id: Id,
  customerName: z.string(),
  submittedAt: IsoDateTime,
  campaign: Campaign,
});
export type CampaignReview = z.infer<typeof CampaignReview>;
export const CreativeReview = z.object({
  id: Id,
  customerName: z.string(),
  submittedAt: IsoDateTime,
  creative: Creative,
});
export type CreativeReview = z.infer<typeof CreativeReview>;
export const ReviewDecision = z
  .object({
    id: Id,
    decision: z.enum(["approve", "request_changes", "reject"]),
    note: z.string().max(500).default(""),
  })
  .refine((d) => d.decision === "approve" || d.note.trim().length >= 5, {
    path: ["note"],
    message: "Tell the customer what needs to change",
  });

export const ProviderHealth = z.object({
  provider: AdProvider,
  lastSyncAt: IsoDateTime.nullable(),
  latencyMs: z.number().nullable(),
  errorRatePercent: z.number().nullable(),
  message: z.string(),
});
export type ProviderHealth = z.infer<typeof ProviderHealth>;

export const Reconciliation = z.object({
  id: Id,
  month: z.string(),
  providerName: z.string(),
  billedToCustomersCents: Cents,
  providerInvoicedCents: Cents,
  varianceCents: SignedCents,
  status: z.enum(["matched", "variance", "awaiting_invoice", "resolved"]),
});
export type Reconciliation = z.infer<typeof Reconciliation>;

export const RevenueMonth = z.object({
  month: z.string(),
  subscriptionCents: Cents,
  platformFeeCents: Cents,
  productionCents: Cents,
  costCents: Cents,
});
export type RevenueMonth = z.infer<typeof RevenueMonth>;

export const FailedJob = z.object({
  id: Id,
  type: z.enum(["creative_render", "provider_submit", "report_sync", "weather_poll", "invoice_sync"]),
  customerName: z.string().nullable(),
  error: z.string(),
  attempts: z.number().int(),
  status: z.enum(["failed", "retrying", "resolved"]),
  failedAt: IsoDateTime,
});
export type FailedJob = z.infer<typeof FailedJob>;

export const WeatherActivation = z.object({
  id: Id,
  customerName: z.string(),
  triggerName: z.string(),
  eventTitle: z.string(),
  mode: z.enum(["manual", "automatic"]),
  outcome: z.enum(["awaiting_approval", "activated", "declined", "blocked_by_cap", "blocked_by_pause"]),
  budgetCents: Cents,
  at: IsoDateTime,
});
export type WeatherActivation = z.infer<typeof WeatherActivation>;

export const SupportTicket = z.object({
  id: Id,
  customerName: z.string(),
  subject: z.string(),
  message: z.string(),
  priority: z.enum(["low", "normal", "high"]),
  status: z.enum(["open", "waiting", "resolved"]),
  replies: z.array(z.object({ from: z.string(), body: z.string(), at: IsoDateTime })),
  createdAt: IsoDateTime,
});
export type SupportTicket = z.infer<typeof SupportTicket>;

export const AuditEntry = z.object({
  id: Id,
  actor: z.string(),
  action: z.string(),
  target: z.string(),
  at: IsoDateTime,
});
export type AuditEntry = z.infer<typeof AuditEntry>;

export const FeatureFlag = z.object({
  key: z.string(),
  description: z.string(),
  enabled: z.boolean(),
  audience: z.enum(["internal", "beta", "everyone"]),
});
export type FeatureFlag = z.infer<typeof FeatureFlag>;

export const AdminOverview = z.object({
  customers: z.array(AdminCustomer),
  campaignReviews: z.array(CampaignReview),
  creativeReviews: z.array(CreativeReview),
  providers: z.array(ProviderHealth),
  reconciliation: z.array(Reconciliation),
  revenue: z.array(RevenueMonth),
  jobs: z.array(FailedJob),
  weather: z.array(WeatherActivation),
  automationHalted: z.boolean(),
  tickets: z.array(SupportTicket),
  audit: z.array(AuditEntry),
  flags: z.array(FeatureFlag),
});
export type AdminOverview = z.infer<typeof AdminOverview>;
