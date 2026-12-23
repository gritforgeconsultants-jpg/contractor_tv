import type { Campaign, Dashboard, DashboardAlert, DateRange, Lead, Metric, MetricKey } from "@ctv/contracts";
import { addDays, daysInRange, eachDay, monthBounds, toIsoDate, today } from "@/lib/dates";
import { geoShapes } from "@/lib/geo";
import { zipsIn } from "./geo";
import { hash, rand, type Tenant } from "./seed";

const delivered = (c: Campaign) =>
  c.providerConfirmation && ["delivering", "ended", "paused"].includes(c.providerConfirmation.status);

/** Invented but repeatable delivery for one campaign on one day. */
function deliveryOn(c: Campaign, date: string) {
  if (!delivered(c) || date < c.startDate || date >= today() || (c.endDate && date > c.endDate)) return null;
  if (
    c.providerConfirmation?.status === "paused" &&
    date >= toIsoDate(new Date(c.providerConfirmation.confirmedAt))
  )
    return null;
  const daily = c.mediaBudgetCents / 30.4;
  const mediaSpendCents = Math.round(daily * (0.8 + rand(`${c.id}${date}`) * 0.32));
  const impressions = Math.round((mediaSpendCents / (3300 + rand(`${date}cpm${c.id}`) * 500)) * 1000);
  const completed = Math.round(impressions * (0.925 + rand(`${date}vcr${c.id}`) * 0.04));
  return {
    mediaSpendCents,
    impressions,
    completed,
    visits: Math.round(impressions * (0.0032 + rand(`${date}v${c.id}`) * 0.0018)),
  };
}

function totals(campaigns: Campaign[], leads: Lead[], range: DateRange) {
  const t = { media: 0, impressions: 0, completed: 0, visits: 0 };
  for (const d of eachDay(range.from, range.to))
    for (const c of campaigns) {
      const x = deliveryOn(c, d);
      if (x) {
        t.media += x.mediaSpendCents;
        t.impressions += x.impressions;
        t.completed += x.completed;
        t.visits += x.visits;
      }
    }
  const inRange = leads.filter((l) => {
    const d = toIsoDate(new Date(l.createdAt));
    return l.campaignId && d >= range.from && d <= range.to && campaigns.some((c) => c.id === l.campaignId);
  });
  const callLeads = inRange.filter((l) => l.channel === "call").length;
  const reach = Math.round(t.impressions / (1.6 + Math.log2(1 + daysInRange(range.from, range.to)) * 0.55));
  return {
    ...t,
    reach,
    leads: inRange.length,
    calls: Math.round(callLeads * 1.5),
    qualified: inRange.filter((l) => ["qualified", "booked", "won"].includes(l.status)).length,
    booked: inRange.filter((l) => ["booked", "won"].includes(l.status)).length,
    revenue: inRange.reduce((s, l) => s + (l.revenueCents ?? 0), 0),
  };
}

const asOf = () => new Date(Date.now() - 3 * 3_600_000).toISOString();
const metric = (
  value: number | null,
  previous: number | null,
  provenance: Metric["provenance"],
  source: string,
  note?: string,
): Metric =>
  value === null || !Number.isFinite(value)
    ? {
        value: null,
        previous: null,
        provenance: "unavailable",
        source,
        asOf: null,
        note: note ?? "Not enough data in this period.",
      }
    : {
        value,
        previous: previous !== null && Number.isFinite(previous) && previous > 0 ? previous : null,
        provenance,
        source,
        asOf: asOf(),
        note,
      };
const ratio = (a: number, b: number) => (b > 0 ? a / b : NaN);

export function withMetrics(c: Campaign, leads: Lead[]): Campaign {
  if (!delivered(c)) return c;
  const t = totals([c], leads, { from: c.startDate, to: today() });
  const month = monthBounds(today());
  const spent = totals([c], [], { from: month.from, to: today() }).media;
  const elapsed = daysInRange(month.from, today()) - 1;
  const length = daysInRange(month.from, month.to);
  const report = "Demo CTV Exchange delivery report";
  return {
    ...c,
    metrics: {
      mediaSpend: metric(t.media, null, "actual", report),
      impressions: metric(t.impressions, null, "actual", report),
      completionRate: metric(ratio(t.completed, t.impressions), null, "actual", report),
      leads: metric(t.leads, null, "modeled", "Lead inbox and attribution"),
      costPerLead: metric(
        ratio(t.media, t.leads),
        null,
        "modeled",
        "Media spend divided by attributed leads",
      ),
    },
    pacing:
      c.status === "live" && c.budgetType === "monthly"
        ? {
            spentCents: spent,
            expectedCents: Math.round((c.mediaBudgetCents * elapsed) / length),
            budgetCents: c.mediaBudgetCents,
            periodEnd: month.to,
          }
        : null,
  };
}

export const monthToDateMedia = (t: Tenant) =>
  totals(t.campaigns, [], { from: monthBounds(today()).from, to: today() }).media;

export function buildDashboard(t: Tenant, range: DateRange, feePercent: number): Dashboard {
  const length = daysInRange(range.from, range.to);
  const prevRange = { from: addDays(range.from, -length), to: addDays(range.from, -1) };
  const now = totals(t.campaigns, t.leads, range);
  const prev = totals(t.campaigns, t.leads, prevRange);
  const fee = 1 + feePercent / 100;
  const ran = now.impressions > 0;
  const report = "Demo CTV Exchange delivery report";
  const make = (
    pickValue: (x: typeof now) => number,
    provenance: Metric["provenance"],
    source: string,
    note?: string,
  ) =>
    ran
      ? metric(pickValue(now), prev.impressions ? pickValue(prev) : null, provenance, source, note)
      : metric(null, null, "unavailable", source, "No campaign delivered in this period.");
  const metrics: Record<MetricKey, Metric> = {
    totalSpend: make(
      (x) => Math.round(x.media * fee),
      "actual",
      "ContractorTV billing",
      "Media plus platform fees. Subscription is not included.",
    ),
    mediaSpend: make((x) => x.media, "actual", report),
    impressions: make((x) => x.impressions, "actual", report),
    householdReach: make(
      (x) => x.reach,
      "estimated",
      report,
      "The provider estimates unique households. It cannot count them exactly.",
    ),
    frequency: make(
      (x) => ratio(x.impressions, x.reach),
      "estimated",
      "Impressions divided by estimated reach",
      "Average times each reached home saw your ad.",
    ),
    completedViews: make((x) => x.completed, "actual", report),
    completionRate: make((x) => ratio(x.completed, x.impressions), "actual", report),
    websiteVisits: make(
      (x) => x.visits,
      "modeled",
      "Household match within 7 days",
      "Visits from households that were served your ad. Some would have visited anyway.",
    ),
    incomingCalls: make(
      (x) => x.calls,
      "actual",
      "Tracking number call log",
      "Every call to your campaign numbers, including repeat and unrelated calls.",
    ),
    qualifiedLeads: make(
      (x) => x.qualified,
      "actual",
      "Lead inbox",
      "Attributed leads your team marked qualified, booked or won.",
    ),
    costPerLead: make(
      (x) => ratio(x.media * fee, x.leads),
      "modeled",
      "Total spend divided by attributed leads",
    ),
    bookedJobs: make((x) => x.booked, "actual", "Lead inbox", "Leads your team marked booked or won."),
    attributedRevenue: make(
      (x) => x.revenue,
      "modeled",
      "Revenue you entered on attributed leads",
      "Includes likely and possible matches, not only verified ones.",
    ),
    roas: make(
      (x) => ratio(x.revenue, x.media * fee),
      "modeled",
      "Attributed revenue divided by total spend",
      "Revenue, not profit. Long sales cycles make recent periods look low.",
    ),
  };

  // Today has no delivery report yet. Leaving it out beats drawing a false drop to zero.
  const daily = eachDay(range.from, range.to)
    .filter((date) => date < today())
    .map((date) => {
      const day = totals(t.campaigns, t.leads, { from: date, to: date });
      return {
        date,
        mediaSpendCents: day.media,
        impressions: day.impressions,
        websiteVisits: day.visits,
        calls: day.calls,
        leads: day.leads,
      };
    });

  const geo = new Map<string, { impressions: number; spendCents: number; leads: number }>();
  for (const c of t.campaigns) {
    const x = totals([c], t.leads, range);
    if (!x.impressions) continue;
    const zips = [...zipsIn(c.include)];
    const weight = (z: string) => 0.35 + (hash(z + c.id) % 100) / 60;
    const sum = zips.reduce((s, z) => s + weight(z), 0);
    for (const z of zips) {
      const row = geo.get(z) ?? { impressions: 0, spendCents: 0, leads: 0 };
      row.impressions += Math.round((x.impressions * weight(z)) / sum);
      row.spendCents += Math.round((x.media * weight(z)) / sum);
      geo.set(z, row);
    }
  }
  for (const l of t.leads) {
    const d = toIsoDate(new Date(l.createdAt));
    const row = geo.get(`zip:${l.zip}`);
    if (row && l.campaignId && d >= range.from && d <= range.to) row.leads++;
  }
  const names = new Map(
    geoShapes.zips.features.map((z) => [z.properties.id, `${z.properties.name} ${z.properties.city}`]),
  );

  const alerts: DashboardAlert[] = [];
  const push = (
    id: string,
    severity: DashboardAlert["severity"],
    title: string,
    message: string,
    href: string | null,
    hoursAgo: number,
  ) =>
    alerts.push({
      id,
      severity,
      title,
      message,
      href,
      createdAt: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(),
    });
  for (const c of t.campaigns)
    if (c.status === "changes_requested")
      push(
        `chg_${c.id}`,
        "critical",
        `${c.name} needs changes`,
        c.reviewNote ?? "",
        `/campaigns/${c.id}`,
        40,
      );
  for (const m of t.storm.matches)
    if (m.status === "awaiting_approval")
      push(
        `wx_${m.id}`,
        "warning",
        "A storm trigger needs your decision",
        `${m.event.title}. Nothing runs until you approve.`,
        "/stormwatch",
        2,
      );
  for (const c of t.creatives)
    if (c.status === "ready_for_approval")
      push(
        `crv_${c.id}`,
        "info",
        `${c.name} is ready to watch`,
        "Approve it or ask for changes.",
        `/studio/${c.id}`,
        5,
      );
  const waiting = t.leads.filter((l) => l.status === "new").length;
  if (waiting)
    push(
      "leads",
      "info",
      `${waiting} new ${waiting === 1 ? "lead has" : "leads have"} not been contacted`,
      "Fast follow-up wins more jobs.",
      "/leads",
      1,
    );

  return {
    range,
    metrics,
    daily,
    geography: [...geo]
      .map(([locationId, v]) => ({ locationId, name: names.get(locationId) ?? locationId, ...v }))
      .sort((a, b) => b.impressions - a.impressions),
    alerts,
    dataCompleteThrough: asOf(),
  };
}
