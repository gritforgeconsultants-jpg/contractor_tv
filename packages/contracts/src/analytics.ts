import { z } from "zod";
import { Cents, Id, IsoDate, IsoDateTime, Metric } from "./common";

export const DateRange = z
  .object({ from: IsoDate, to: IsoDate })
  .refine((r) => r.from <= r.to, { path: ["to"], message: "End date must be on or after the start date" });
export type DateRange = z.infer<typeof DateRange>;

export const MetricKey = z.enum([
  "totalSpend",
  "mediaSpend",
  "impressions",
  "householdReach",
  "frequency",
  "completedViews",
  "completionRate",
  "websiteVisits",
  "incomingCalls",
  "qualifiedLeads",
  "costPerLead",
  "bookedJobs",
  "attributedRevenue",
  "roas",
]);
export type MetricKey = z.infer<typeof MetricKey>;

export const DailyPoint = z.object({
  date: IsoDate,
  mediaSpendCents: Cents,
  impressions: z.number().int(),
  websiteVisits: z.number().int(),
  calls: z.number().int(),
  leads: z.number().int(),
});
export type DailyPoint = z.infer<typeof DailyPoint>;

export const GeoPerformance = z.object({
  locationId: Id,
  name: z.string(),
  impressions: z.number().int(),
  leads: z.number().int(),
  spendCents: Cents,
});
export type GeoPerformance = z.infer<typeof GeoPerformance>;

export const DashboardAlert = z.object({
  id: Id,
  severity: z.enum(["info", "warning", "critical", "success"]),
  title: z.string(),
  message: z.string(),
  href: z.string().nullable(),
  createdAt: IsoDateTime,
});
export type DashboardAlert = z.infer<typeof DashboardAlert>;

export const Dashboard = z.object({
  range: DateRange,
  metrics: z.record(MetricKey, Metric),
  daily: z.array(DailyPoint),
  geography: z.array(GeoPerformance),
  alerts: z.array(DashboardAlert),
  /** Delivery reports lag. Everything after this instant is incomplete. */
  dataCompleteThrough: IsoDateTime,
});
export type Dashboard = z.infer<typeof Dashboard>;
