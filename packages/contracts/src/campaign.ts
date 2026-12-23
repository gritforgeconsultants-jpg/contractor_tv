import { z } from "zod";
import { CampaignObjective } from "./account";
import { Cents, Id, IsoDate, IsoDateTime, Metric, Phone, WebUrl } from "./common";
import { TargetArea, TargetingMethod } from "./geo";

/** What a given advertising partner can do. The UI renders controls from this, never from assumptions. */
export const AdProvider = z.object({
  id: Id,
  name: z.string(),
  description: z.string(),
  status: z.enum(["operational", "degraded", "down", "not_connected"]),
  capabilities: z.object({
    targeting: z.array(TargetingMethod),
    exclusions: z.boolean(),
    dayparting: z.boolean(),
    audiences: z.boolean(),
    maxRadiusMiles: z.number().nullable(),
    creativeDurations: z.array(z.union([z.literal(15), z.literal(30)])),
    minimumMonthlyMediaCents: Cents,
    reviewBusinessDays: z.number().int().positive(),
  }),
});
export type AdProvider = z.infer<typeof AdProvider>;

export const Audience = z.object({
  id: Id,
  providerId: Id,
  name: z.string(),
  description: z.string(),
  dataSource: z.string(),
  availability: z.enum(["available", "limited", "unavailable"]),
  estimatedReach: Metric,
  /** Added cost on top of base CPM. */
  cpmSurchargeCents: Cents,
  /** Compliance or partner rules the advertiser must know before selecting. */
  restrictions: z.array(z.string()),
});
export type Audience = z.infer<typeof Audience>;

/**
 * Lifecycle. `live` may only be set from a confirmed provider delivery status, never by a client and never
 * by our own approval. See ProviderConfirmation.
 */
export const CampaignStatus = z.enum([
  "draft",
  "in_review",
  "changes_requested",
  "approved",
  "submitted_to_provider",
  "scheduled",
  "live",
  "paused",
  "completed",
  "rejected",
]);
export type CampaignStatus = z.infer<typeof CampaignStatus>;

export const ProviderConfirmation = z.object({
  providerId: Id,
  externalCampaignId: z.string(),
  status: z.enum(["received", "scheduled", "delivering", "paused", "ended", "rejected"]),
  confirmedAt: IsoDateTime,
});

export const Daypart = z.enum(["early_morning", "daytime", "early_evening", "prime_time", "late_night"]);
export type Daypart = z.infer<typeof Daypart>;

/** One schema per wizard step, so client and server validate the same rules. */
export const ObjectiveStep = z.object({
  name: z.string().trim().min(3, "Give this campaign a name").max(80),
  objective: CampaignObjective,
});
export const ServicesStep = z.object({
  services: z.array(z.string()).min(1, "Choose at least one service to advertise"),
  offer: z.string().trim().max(120, "Keep the offer under 120 characters").default(""),
  callToAction: z
    .string()
    .trim()
    .min(3, "Tell viewers what to do next")
    .max(40, "Keep it under 40 characters"),
  landingPage: WebUrl,
  trackingPhone: Phone,
});
export const GeographyStep = z.object({
  providerId: Id,
  include: z.array(TargetArea).min(1, "Add at least one area to target"),
  exclude: z.array(TargetArea).default([]),
});
export const AudienceStep = z.object({ audienceIds: z.array(Id).default([]) });
export const CreativeStep = z.object({ creativeId: z.string().min(1, "Choose a commercial") });
export const BudgetStep = z
  .object({
    budgetType: z.enum(["monthly", "total"]),
    /** Media only. Fees are added on top and itemized in the quote. */
    mediaBudgetCents: Cents.min(50_000, "The minimum media budget is $500"),
    startDate: IsoDate,
    endDate: IsoDate.nullable().default(null),
    dayparts: z.array(Daypart).default([]),
  })
  .refine((b) => !b.endDate || b.endDate > b.startDate, {
    path: ["endDate"],
    message: "End date must be after the start date",
  })
  .refine((b) => b.budgetType === "monthly" || b.endDate, {
    path: ["endDate"],
    message: "A total budget needs an end date",
  });

/** Every step may be partially complete while drafting. */
export const CampaignDraft = z.object({
  id: Id,
  step: z.number().int().min(0).max(6),
  values: z.object({
    name: z.string(),
    objective: CampaignObjective.nullable(),
    services: z.array(z.string()),
    offer: z.string(),
    callToAction: z.string(),
    landingPage: z.string(),
    trackingPhone: z.string(),
    providerId: z.string(),
    include: z.array(TargetArea),
    exclude: z.array(TargetArea),
    audienceIds: z.array(z.string()),
    creativeId: z.string(),
    budgetType: z.enum(["monthly", "total"]),
    mediaBudgetCents: Cents,
    startDate: z.string(),
    endDate: z.string().nullable(),
    dayparts: z.array(Daypart),
  }),
  updatedAt: IsoDateTime,
});
export type CampaignDraft = z.infer<typeof CampaignDraft>;
export type CampaignDraftValues = CampaignDraft["values"];

export const QuoteInput = z.object({
  providerId: Id,
  include: z.array(TargetArea).min(1),
  exclude: z.array(TargetArea).default([]),
  audienceIds: z.array(Id).default([]),
  budgetType: z.enum(["monthly", "total"]),
  mediaBudgetCents: Cents,
  startDate: IsoDate,
  endDate: IsoDate.nullable(),
  dayparts: z.array(Daypart).default([]),
  creativeId: z.string().default(""),
  /** User-adjustable planning assumption: average times each household sees the ad. */
  targetFrequency: z.number().min(1).max(12).default(4),
});
export type QuoteInput = z.input<typeof QuoteInput>;

export const PriceLine = z.object({
  kind: z.enum(["media", "platform_fee", "production", "tax"]),
  label: z.string(),
  amountCents: Cents,
  detail: z.string(),
});
export const CampaignQuote = z.object({
  /** Priced server-side. The client displays these numbers and never recomputes them. */
  lines: z.array(PriceLine),
  totalCents: Cents,
  billingPeriod: z.enum(["month", "campaign"]),
  cpmCents: z.object({ low: Cents, high: Cents }),
  impressions: z.object({ low: z.number().int(), high: z.number().int() }),
  reach: z.object({ low: z.number().int(), high: z.number().int() }),
  assumptions: z.array(z.string()),
  warnings: z.array(z.string()),
  provenance: z.literal("estimated"),
});
export type CampaignQuote = z.infer<typeof CampaignQuote>;

export const SubmitCampaignInput = z.object({
  draftId: Id,
  acceptTerms: z.literal(true, { error: "Accept the advertising terms to continue" }),
  confirmCreativeRights: z.literal(true, {
    error: "Confirm you have rights to everything in this commercial",
  }),
  /** What the user saw when they clicked. The server re-quotes and rejects with `conflict` on a mismatch. */
  acknowledgedTotalCents: Cents,
});

export const Campaign = z.object({
  id: Id,
  name: z.string(),
  objective: CampaignObjective,
  status: CampaignStatus,
  providerId: Id,
  providerConfirmation: ProviderConfirmation.nullable(),
  /** Reviewer message when changes are requested or the campaign is rejected. */
  reviewNote: z.string().nullable(),
  services: z.array(z.string()),
  offer: z.string(),
  callToAction: z.string(),
  landingPage: z.string(),
  trackingPhone: z.string(),
  include: z.array(TargetArea),
  exclude: z.array(TargetArea),
  audienceIds: z.array(Id),
  creativeId: Id,
  budgetType: z.enum(["monthly", "total"]),
  mediaBudgetCents: Cents,
  startDate: IsoDate,
  endDate: IsoDate.nullable(),
  dayparts: z.array(Daypart),
  source: z.enum(["manual", "stormwatch"]),
  createdAt: IsoDateTime,
  metrics: z.object({
    mediaSpend: Metric,
    impressions: Metric,
    completionRate: Metric,
    leads: Metric,
    costPerLead: Metric,
  }),
  pacing: z
    .object({ spentCents: Cents, expectedCents: Cents, budgetCents: Cents, periodEnd: IsoDate })
    .nullable(),
});
export type Campaign = z.infer<typeof Campaign>;

/** Statuses that count as running in the UI. `live` additionally requires a delivering confirmation. */
export function isConfirmedLive(c: Pick<Campaign, "status" | "providerConfirmation">): boolean {
  return c.status === "live" && c.providerConfirmation?.status === "delivering";
}
