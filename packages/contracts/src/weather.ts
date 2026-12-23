import { z } from "zod";
import { Cents, Id, IsoDateTime } from "./common";
import { TargetArea } from "./geo";

export const WeatherHazard = z.enum([
  "hail",
  "severe_thunderstorm",
  "high_wind",
  "tornado",
  "extreme_heat",
  "freeze",
  "heavy_rain",
  "flood",
  "snowstorm",
]);
export type WeatherHazard = z.infer<typeof WeatherHazard>;

/**
 * Evidence ladder. A warning says conditions are dangerous; it does not say anything was damaged.
 * Copy and automation must never treat a lower rung as a higher one.
 */
export const WeatherEvidence = z.enum([
  "forecast",
  "watch",
  "warning",
  "observed_report",
  "confirmed_damage",
]);
export type WeatherEvidence = z.infer<typeof WeatherEvidence>;

export const WeatherEvent = z.object({
  id: Id,
  hazard: WeatherHazard,
  evidence: WeatherEvidence,
  title: z.string(),
  description: z.string(),
  areas: z.array(TargetArea),
  source: z.string(),
  startsAt: IsoDateTime,
  endsAt: IsoDateTime,
  isActive: z.boolean(),
});
export type WeatherEvent = z.infer<typeof WeatherEvent>;

export const StormTrigger = z.object({
  id: Id,
  name: z.string().trim().min(2, "Name this trigger").max(60),
  enabled: z.boolean(),
  hazards: z.array(WeatherHazard).min(1, "Choose at least one weather type"),
  minimumEvidence: WeatherEvidence,
  areas: z.array(TargetArea).min(1, "Add at least one area"),
  /** Must reference a creative the customer and the platform have both approved. */
  creativeId: z.string().min(1, "Choose an approved commercial"),
  dailyBudgetCents: Cents.min(5_000, "Set a daily budget of at least $50"),
  eventBudgetCapCents: Cents.min(10_000, "Set an event cap of at least $100"),
  monthlyBudgetCapCents: Cents.min(10_000, "Set a monthly cap of at least $100"),
  durationDays: z.number().int().min(1, "Run for at least 1 day").max(30, "Run for 30 days or fewer"),
  /** Defaults to manual. Automatic requires a recorded opt-in. */
  activation: z.enum(["manual", "automatic"]).default("manual"),
  automaticConsentAt: IsoDateTime.nullable().default(null),
});
export type StormTrigger = z.infer<typeof StormTrigger>;

export const SaveTriggerInput = StormTrigger.omit({ id: true, automaticConsentAt: true })
  .extend({ id: Id.optional(), consentToAutomatic: z.boolean().default(false) })
  .refine((t) => t.activation === "manual" || t.consentToAutomatic, {
    path: ["consentToAutomatic"],
    message: "Confirm that StormWatch may spend up to your caps without asking first",
  })
  .refine((t) => t.eventBudgetCapCents >= t.dailyBudgetCents, {
    path: ["eventBudgetCapCents"],
    message: "The event cap must be at least one day of budget",
  })
  .refine((t) => t.monthlyBudgetCapCents >= t.eventBudgetCapCents, {
    path: ["monthlyBudgetCapCents"],
    message: "The monthly cap must be at least the event cap",
  });

export const TriggerMatch = z.object({
  id: Id,
  triggerId: Id,
  triggerName: z.string(),
  event: WeatherEvent,
  status: z.enum(["awaiting_approval", "approved", "declined", "expired", "blocked_by_pause"]),
  proposedBudgetCents: Cents,
  campaignId: Id.nullable(),
  createdAt: IsoDateTime,
});
export type TriggerMatch = z.infer<typeof TriggerMatch>;

export const StormWatchState = z.object({
  /** Emergency pause. While true nothing may activate, whatever a trigger says. */
  paused: z.boolean(),
  pausedAt: IsoDateTime.nullable(),
  spentThisMonthCents: Cents,
  events: z.array(WeatherEvent),
  triggers: z.array(StormTrigger),
  matches: z.array(TriggerMatch),
  historyAvailable: z.boolean(),
  feedUpdatedAt: IsoDateTime,
});
export type StormWatchState = z.infer<typeof StormWatchState>;
