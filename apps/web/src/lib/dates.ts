/** Calendar dates are handled as local YYYY-MM-DD strings, so no timezone can shift a day. */
export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function parseIsoDate(iso: string): Date {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}
export const today = () => toIsoDate(new Date());
/** Inclusive count of days between two dates. */
export function daysInRange(from: string, to: string): number {
  return Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / 86_400_000) + 1;
}
export function eachDay(from: string, to: string): string[] {
  return Array.from({ length: Math.max(0, daysInRange(from, to)) }, (_, i) => addDays(from, i));
}
export function monthBounds(iso: string): { from: string; to: string } {
  const d = parseIsoDate(iso);
  return {
    from: toIsoDate(new Date(d.getFullYear(), d.getMonth(), 1)),
    to: toIsoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  };
}
/** First day of the calendar month that many months back. */
export function monthsAgo(months: number): string {
  const d = new Date();
  return toIsoDate(new Date(d.getFullYear(), d.getMonth() - months, 1));
}
