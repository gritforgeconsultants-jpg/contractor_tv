import type { Lead } from "@ctv/contracts";
import { confidenceLabel, leadStatus } from "./labels";

/** Quotes a cell and defuses spreadsheet formulas: names and notes come from strangers on the internet. */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
export function leadsToCsv(leads: Lead[]): string {
  const dollars = (c: number | null) => (c === null ? null : c / 100);
  const header = [
    "Received",
    "Name",
    "Phone",
    "Email",
    "City",
    "ZIP",
    "Service",
    "Came from",
    "Campaign",
    "Attribution",
    "Status",
    "Estimated value",
    "Revenue",
    "Appointment",
    "Follow up",
    "Lost reason",
  ];
  const rows = leads.map((l) => [
    l.createdAt,
    l.name,
    l.phone,
    l.email,
    l.city,
    l.zip,
    l.service,
    l.channel,
    l.campaignName,
    confidenceLabel[l.attribution.confidence],
    leadStatus[l.status].label,
    dollars(l.estimatedValueCents),
    dollars(l.revenueCents),
    l.appointmentAt,
    l.followUpAt,
    l.lostReason,
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}
