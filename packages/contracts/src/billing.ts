import { z } from "zod";
import { Cents, Id, IsoDate, IsoDateTime, SignedCents } from "./common";

export const Plan = z.object({
  id: Id,
  name: z.string(),
  monthlyCents: Cents,
  /** Percent of media spend, e.g. 15 means 15%. */
  platformFeePercent: z.number().min(0).max(100),
  includedCommercials: z.number().int(),
  stormWatch: z.boolean(),
  features: z.array(z.string()),
});
export type Plan = z.infer<typeof Plan>;

export const PaymentMethod = z.object({
  id: Id,
  brand: z.string(),
  last4: z.string().length(4),
  expMonth: z.number().int(),
  expYear: z.number().int(),
  isDefault: z.boolean(),
});
export type PaymentMethod = z.infer<typeof PaymentMethod>;

export const ChargeKind = z.enum(["subscription", "media", "platform_fee", "production", "credit"]);
export type ChargeKind = z.infer<typeof ChargeKind>;

export const Transaction = z.object({
  id: Id,
  date: IsoDate,
  kind: ChargeKind,
  description: z.string(),
  amountCents: SignedCents,
  status: z.enum(["pending", "paid", "failed", "refunded"]),
  invoiceId: Id.nullable(),
});
export type Transaction = z.infer<typeof Transaction>;

export const Invoice = z.object({
  id: Id,
  number: z.string(),
  periodStart: IsoDate,
  periodEnd: IsoDate,
  issuedAt: IsoDate,
  status: z.enum(["open", "paid", "past_due", "void"]),
  lines: z.array(z.object({ kind: ChargeKind, description: z.string(), amountCents: SignedCents })),
  totalCents: SignedCents,
});
export type Invoice = z.infer<typeof Invoice>;

export const SpendingLimits = z.object({
  monthlyMediaCapCents: Cents.min(50_000, "Set a cap of at least $500"),
  alertAtPercent: z.number().int().min(10).max(100),
  pauseAtCap: z.boolean(),
});
export type SpendingLimits = z.infer<typeof SpendingLimits>;

export const BillingOverview = z.object({
  subscription: z.object({
    planId: Id,
    status: z.enum(["trialing", "active", "past_due", "canceled"]),
    renewsAt: IsoDate,
    cancelAtPeriodEnd: z.boolean(),
  }),
  plans: z.array(Plan),
  paymentMethods: z.array(PaymentMethod),
  invoices: z.array(Invoice),
  transactions: z.array(Transaction),
  limits: SpendingLimits,
  monthToDate: z.object({
    mediaCents: Cents,
    platformFeeCents: Cents,
    productionCents: Cents,
    subscriptionCents: Cents,
  }),
  asOf: IsoDateTime,
});
export type BillingOverview = z.infer<typeof BillingOverview>;
