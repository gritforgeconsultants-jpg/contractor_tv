import type { Metric } from "@ctv/contracts";
import { parseIsoDate } from "./dates";

const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Shows cents only when there are any. */
export const formatMoney = (cents: number) => (cents % 100 === 0 ? usd0 : usd2).format(cents / 100);
export const formatMoneyRounded = (cents: number) => usd0.format(cents / 100);
export const formatNumber = (n: number) => integer.format(n);
export const formatCompact = (n: number) => (Math.abs(n) < 10_000 ? integer.format(n) : compact.format(n));
export const formatPercent = (ratio: number, digits = 1) => `${(ratio * 100).toFixed(digits)}%`;
export const formatRange = (r: { low: number; high: number }) =>
  `${formatCompact(r.low)} to ${formatCompact(r.high)}`;

export function formatDate(
  iso: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" },
) {
  return (iso.length === 10 ? parseIsoDate(iso) : new Date(iso)).toLocaleDateString("en-US", opts);
}
export const formatShortDate = (iso: string) => formatDate(iso, { month: "short", day: "numeric" });
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export function formatRelative(iso: string, now = Date.now()): string {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);
  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  if (Math.abs(minutes) < 60 * 24) return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(Math.round(minutes / 1440), "day");
}
export function formatPhone(phone: string): string {
  const d = phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : phone;
}

export type MetricFormat = "money" | "moneyRounded" | "count" | "percent" | "decimal" | "multiple";
export function formatMetricValue(value: number | null, format: MetricFormat): string {
  if (value === null) return "Not available";
  switch (format) {
    case "money":
      return formatMoney(value);
    case "moneyRounded":
      return formatMoneyRounded(value);
    case "count":
      return formatCompact(value);
    case "percent":
      return formatPercent(value);
    case "decimal":
      return value.toFixed(1);
    case "multiple":
      return `${value.toFixed(1)}×`;
  }
}
/** Fractional change against the previous period. Null when there is nothing honest to compare. */
export function metricDelta(m: Pick<Metric, "value" | "previous">): number | null {
  if (m.value === null || !m.previous) return null;
  return (m.value - m.previous) / m.previous;
}
