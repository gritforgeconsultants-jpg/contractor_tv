import { z } from "zod";
import { Cents, Id, IsoDateTime } from "./common";

export const LeadStatus = z.enum(["new", "contacted", "qualified", "booked", "won", "lost"]);
export type LeadStatus = z.infer<typeof LeadStatus>;

export const LeadActivity = z.object({
  id: Id,
  kind: z.enum(["call", "form", "note", "status", "appointment"]),
  body: z.string(),
  at: IsoDateTime,
  callDurationSec: z.number().int().nullable().default(null),
  callOutcome: z.enum(["answered", "missed", "voicemail"]).nullable().default(null),
});
export type LeadActivity = z.infer<typeof LeadActivity>;

export const Lead = z.object({
  id: Id,
  name: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  city: z.string(),
  zip: z.string(),
  service: z.string(),
  channel: z.enum(["call", "form"]),
  campaignId: Id.nullable(),
  campaignName: z.string().nullable(),
  attribution: z.object({
    /**
     * verified: dialed the campaign's unique number or scanned its QR code.
     * likely: household saw the ad and visited within the window.
     * possible: matched on area and time only.
     * unknown: no usable signal.
     */
    confidence: z.enum(["verified", "likely", "possible", "unknown"]),
    reason: z.string(),
  }),
  status: LeadStatus,
  estimatedValueCents: Cents.nullable(),
  revenueCents: Cents.nullable(),
  appointmentAt: IsoDateTime.nullable(),
  followUpAt: IsoDateTime.nullable(),
  lostReason: z.string().nullable(),
  createdAt: IsoDateTime,
  activity: z.array(LeadActivity),
});
export type Lead = z.infer<typeof Lead>;

export const UpdateLeadInput = z.object({
  id: Id,
  status: LeadStatus.optional(),
  estimatedValueCents: Cents.nullable().optional(),
  revenueCents: Cents.nullable().optional(),
  appointmentAt: IsoDateTime.nullable().optional(),
  followUpAt: IsoDateTime.nullable().optional(),
  lostReason: z.string().max(200).nullable().optional(),
});
