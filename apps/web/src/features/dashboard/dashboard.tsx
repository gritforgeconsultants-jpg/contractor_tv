"use client";
import type { Campaign, Dashboard, DashboardAlert, DateRange, MetricKey } from "@ctv/contracts";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Notice,
  Panel,
  PanelHeader,
  ProvenanceLegend,
  Segmented,
  Skeleton,
  Table,
  cn,
} from "@ctv/ui";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  CloudLightning,
  Info,
  Plus,
  TriangleAlert,
  Tv,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Async } from "@/components/async";
import type { Series } from "@/components/charts/trend-chart";
import { MapView } from "@/components/map";
import { ramp, rampColor, type MapRegion } from "@/components/map/types";
import { MetricHeadline, MetricRow } from "@/components/metric";
import { PageHeader } from "@/components/page";
import { CreativeStatusBadge } from "@/components/status";
import { CampaignTable } from "@/features/campaigns/campaign-table";
import { CommercialFrame } from "@/features/studio/player";
import { presetRange, type Preset } from "@/lib/date-range";
import { today } from "@/lib/dates";
import {
  formatCompact,
  formatDateTime,
  formatMoneyRounded,
  formatNumber,
  formatPhone,
  formatRelative,
  formatShortDate,
  type MetricFormat,
} from "@/lib/format";
import { geoShapes } from "@/lib/geo";
import { confidenceLabel, evidenceLabel, leadStatus } from "@/lib/labels";
import { useAssets, useCampaigns, useCreatives, useDashboard, useLeads, useStorm } from "@/services/queries";

const TrendChart = dynamic(() => import("@/components/charts/trend-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-64" />,
});

const metricInfo: Record<
  MetricKey,
  { label: string; format: MetricFormat; better?: "up" | "down" | "neutral" }
> = {
  totalSpend: { label: "Total advertising spend", format: "moneyRounded", better: "neutral" },
  mediaSpend: { label: "Media spend", format: "moneyRounded", better: "neutral" },
  impressions: { label: "Impressions", format: "count" },
  householdReach: { label: "Household reach", format: "count" },
  frequency: { label: "Frequency per home", format: "decimal", better: "neutral" },
  completedViews: { label: "Completed views", format: "count" },
  completionRate: { label: "Video completion rate", format: "percent" },
  websiteVisits: { label: "Website visits", format: "count" },
  incomingCalls: { label: "Incoming calls", format: "count" },
  qualifiedLeads: { label: "Qualified leads", format: "count" },
  costPerLead: { label: "Cost per lead", format: "moneyRounded", better: "down" },
  bookedJobs: { label: "Booked jobs", format: "count" },
  attributedRevenue: { label: "Attributed revenue", format: "moneyRounded" },
  roas: { label: "Return on ad spend", format: "multiple" },
};
const headline: MetricKey[] = ["totalSpend", "qualifiedLeads", "bookedJobs", "attributedRevenue"];
const ledger: { title: string; keys: MetricKey[] }[] = [
  {
    title: "Who saw it",
    keys: ["impressions", "householdReach", "frequency", "completedViews", "completionRate"],
  },
  {
    title: "Response and cost",
    keys: ["websiteVisits", "incomingCalls", "mediaSpend", "costPerLead", "roas"],
  },
];

function RangeFilter({
  preset,
  range,
  onChange,
}: {
  preset: Preset;
  range: DateRange;
  onChange: (p: Preset, r: DateRange) => void;
}) {
  return (
    <div className="flex flex-wrap items-end justify-end gap-2">
      {preset === "custom" && (
        <div className="flex gap-2">
          <Field label={<span className="sr-only">From</span>}>
            <Input
              type="date"
              value={range.from}
              max={range.to}
              onChange={(e) => e.target.value && onChange("custom", { ...range, from: e.target.value })}
            />
          </Field>
          <Field label={<span className="sr-only">To</span>}>
            <Input
              type="date"
              value={range.to}
              min={range.from}
              max={today()}
              onChange={(e) => e.target.value && onChange("custom", { ...range, to: e.target.value })}
            />
          </Field>
        </div>
      )}
      <Segmented
        label="Date range"
        value={preset}
        onChange={(p) => onChange(p, p === "custom" ? range : presetRange(p, today()))}
        className="max-w-full overflow-x-auto"
        options={[
          { value: "7", label: "7 days" },
          { value: "30", label: "30 days" },
          { value: "90", label: "90 days" },
          { value: "month", label: "This month" },
          { value: "custom", label: "Custom" },
        ]}
      />
    </div>
  );
}

type TrendKey = "spend" | "impressions" | "visits" | "response";
const trends: Record<TrendKey, { label: string; money?: boolean; series: Series[] }> = {
  response: {
    label: "Calls and leads",
    series: [
      { key: "calls", label: "Calls", color: "#1f5eff" },
      { key: "leads", label: "Leads", color: "#059669" },
    ],
  },
  spend: {
    label: "Media spend",
    money: true,
    series: [{ key: "mediaSpendCents", label: "Media spend", color: "#1f5eff" }],
  },
  impressions: {
    label: "Impressions",
    series: [{ key: "impressions", label: "Impressions", color: "#1f5eff" }],
  },
  visits: {
    label: "Website visits",
    series: [{ key: "websiteVisits", label: "Website visits", color: "#1f5eff" }],
  },
};
function TrendPanel({ data }: { data: Dashboard }) {
  const [key, setKey] = useState<TrendKey>("spend");
  const [asTable, setAsTable] = useState(false);
  const t = trends[key];
  const total = (s: Series) => data.daily.reduce((sum, d) => sum + d[s.key], 0);
  const show = (v: number) => (t.money ? formatMoneyRounded(v) : formatNumber(v));
  return (
    <Panel>
      <PanelHeader
        title="Day by day"
        actions={
          <Button variant="ghost" size="sm" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
            {asTable ? "Show chart" : "Show table"}
          </Button>
        }
      />
      <div className="px-5 pb-5">
        <Segmented
          label="Measure"
          value={key}
          onChange={setKey}
          className="max-w-full overflow-x-auto"
          options={(Object.keys(trends) as TrendKey[]).map((k) => ({ value: k, label: trends[k].label }))}
        />
        <ul className="my-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {t.series.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />
              {s.label} <strong className="font-semibold">{show(total(s))}</strong>
            </li>
          ))}
        </ul>
        {asTable ? (
          <div className="-mx-5 max-h-64 overflow-y-auto">
            <Table caption={`${t.label} by day`}>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  {t.series.map((s) => (
                    <th key={s.key} scope="col" className="text-right">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...data.daily].reverse().map((d) => (
                  <tr key={d.date}>
                    <td>{formatShortDate(d.date)}</td>
                    {t.series.map((s) => (
                      <td key={s.key} className="text-right tabular-nums">
                        {show(d[s.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : (
          <TrendChart
            data={data.daily}
            series={t.series}
            money={t.money}
            label={`${t.label} by day from ${formatShortDate(data.range.from)} to ${formatShortDate(data.range.to)}. ${t.series.map((s) => `${s.label} total ${show(total(s))}`).join(". ")}. Use Show table for daily values.`}
          />
        )}
      </div>
    </Panel>
  );
}

const alertIcon = { info: Info, warning: TriangleAlert, critical: CircleAlert, success: CircleCheck };
const alertColor = {
  info: "text-brand",
  warning: "text-caution-mark",
  critical: "text-critical",
  success: "text-positive",
};
function Alerts({ alerts }: { alerts: DashboardAlert[] }) {
  return (
    <Panel>
      <PanelHeader title="Needs your attention" />
      {alerts.length === 0 ? (
        <EmptyState icon={<CircleCheck />} title="You are all caught up" className="py-8" />
      ) : (
        <ul>
          {alerts.map((a) => {
            const Icon = alertIcon[a.severity];
            const body = (
              <>
                <Icon
                  className={cn("mt-0.5 size-4 shrink-0", alertColor[a.severity])}
                  aria-label={a.severity}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{a.title}</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-ink-2">{a.message}</span>
                </span>
              </>
            );
            return (
              <li key={a.id} className="border-t border-line">
                {a.href ? (
                  <Link href={a.href} className="flex gap-3 px-5 py-3 hover:bg-canvas">
                    {body}
                    <ArrowRight className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden="true" />
                  </Link>
                ) : (
                  <div className="flex gap-3 px-5 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function Geography({ data }: { data: Dashboard }) {
  const [measure, setMeasure] = useState<"impressions" | "leads">("impressions");
  const { regions, max, top } = useMemo(() => {
    const rows = new Map(data.geography.map((g) => [g.locationId, g]));
    const max = Math.max(0, ...data.geography.map((g) => g[measure]));
    const regions: MapRegion[] = geoShapes.zips.features.map((z) => {
      const row = rows.get(z.properties.id);
      return {
        id: z.properties.id,
        name: `${z.properties.name} ${z.properties.city}`,
        geometry: z.geometry,
        fill: row ? rampColor(row[measure], max) : null,
        detail: row ? `${formatCompact(row.impressions)} impressions, ${row.leads} leads` : "Not targeted",
      };
    });
    return { regions, max, top: [...data.geography].sort((a, b) => b[measure] - a[measure]).slice(0, 5) };
  }, [data.geography, measure]);
  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        title="Where it is working"
        description="By ZIP code"
        actions={
          <Segmented
            label="Map measure"
            value={measure}
            onChange={setMeasure}
            options={[
              { value: "impressions", label: "Impressions" },
              { value: "leads", label: "Leads" },
            ]}
          />
        }
      />
      {data.geography.length === 0 ? (
        <EmptyState title="No areas to show">Areas appear here once a campaign delivers.</EmptyState>
      ) : (
        <div className="grid border-t border-line md:grid-cols-[minmax(0,1fr)_16rem]">
          <MapView
            className="h-80 md:h-96"
            regions={regions}
            label={`Map of ${measure} by ZIP code. Highest: ${top.map((t) => t.name).join(", ")}.`}
          />
          <div className="border-t border-line p-5 md:border-t-0 md:border-l">
            <h3 className="text-sm font-semibold">Top areas</h3>
            <ol className="mt-2">
              {top.map((t) => (
                <li
                  key={t.locationId}
                  className="flex justify-between gap-3 border-t border-line py-2 text-sm first:border-t-0"
                >
                  <span className="truncate">{t.name}</span>
                  <span className="font-semibold tabular-nums">{formatCompact(t[measure])}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 text-xs text-ink-3" aria-hidden="true">
              <div className="flex h-2 overflow-hidden rounded-full">
                {ramp.map((c) => (
                  <span key={c} className="flex-1" style={{ background: c }} />
                ))}
              </div>
              <div className="mt-1 flex justify-between">
                <span>0</span>
                <span>{formatCompact(max)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}

function RecentLeads() {
  const leads = useLeads();
  return (
    <Panel>
      <PanelHeader title="Recent leads" actions={<PanelLink href="/leads">All leads</PanelLink>} />
      <Async query={leads}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState title="No leads yet">Calls and forms from your campaigns land here.</EmptyState>
          ) : (
            <ul>
              {list.slice(0, 6).map((l) => (
                <li key={l.id} className="border-t border-line">
                  <Link
                    href={`/leads?lead=${l.id}`}
                    className="flex items-center gap-3 px-5 py-2.5 hover:bg-canvas"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{l.name}</span>
                      <span className="block truncate text-[0.8125rem] text-ink-3">
                        {l.service} · {formatPhone(l.phone)}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <Badge tone={leadStatus[l.status].tone}>{leadStatus[l.status].label}</Badge>
                      <span className="text-xs text-ink-3">
                        {formatRelative(l.createdAt)} · {confidenceLabel[l.attribution.confidence]}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
    </Panel>
  );
}

const PanelLink = ({ href, children }: { href: string; children: string }) => (
  <Link href={href} className="text-[0.8125rem] font-semibold text-brand hover:underline">
    {children}
  </Link>
);

function Weather() {
  const storm = useStorm();
  return (
    <Panel>
      <PanelHeader
        title="Weather opportunities"
        actions={<PanelLink href="/stormwatch">Open StormWatch</PanelLink>}
      />
      <Async query={storm}>
        {(s) => {
          const active = s.events.filter((e) => e.isActive).slice(0, 4);
          return active.length === 0 ? (
            <EmptyState icon={<CloudLightning />} title="Quiet skies">
              Active weather in your market shows here.
            </EmptyState>
          ) : (
            <ul>
              {active.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-t border-line px-5 py-3"
                >
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-sm font-semibold">{e.title}</p>
                    <p className="text-[0.8125rem] text-ink-3">{e.areas.map((a) => a.name).join(", ")}</p>
                  </div>
                  <Badge tone={evidenceLabel[e.evidence].tone}>{evidenceLabel[e.evidence].label}</Badge>
                </li>
              ))}
              <li className="border-t border-line px-5 py-2.5 text-[0.8125rem] text-ink-3">
                Alerts describe weather, not damage.
              </li>
            </ul>
          );
        }}
      </Async>
    </Panel>
  );
}

function Commercials() {
  const creatives = useCreatives();
  const assets = useAssets();
  return (
    <Panel>
      <PanelHeader title="Your commercials" actions={<PanelLink href="/studio">Open studio</PanelLink>} />
      <Async query={creatives}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState
              title="No commercials yet"
              action={
                <Button asChild variant="secondary">
                  <Link href="/studio">Make a commercial</Link>
                </Button>
              }
            />
          ) : (
            <ul className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
              {list.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <Link href={`/studio/${c.id}`} className="group block">
                    <CommercialFrame creative={c} assets={assets.data} />
                    <span className="mt-2 block truncate text-sm font-semibold group-hover:underline">
                      {c.name}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.8125rem] whitespace-nowrap text-ink-3">
                      <CreativeStatusBadge status={c.status} /> {c.durationSec} sec
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
    </Panel>
  );
}

export function DashboardScreen() {
  const [preset, setPreset] = useState<Preset>("30");
  const [range, setRange] = useState<DateRange>(() => presetRange("30", today()));
  const dashboard = useDashboard(range);
  const campaigns = useCampaigns();
  const running = (list: Campaign[]) =>
    list.filter((c) => ["live", "paused", "scheduled", "submitted_to_provider"].includes(c.status));
  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          dashboard.data
            ? `Delivery data is complete through ${formatDateTime(dashboard.data.dataCompleteThrough)}.`
            : "How your advertising is performing."
        }
        actions={
          <RangeFilter
            preset={preset}
            range={range}
            onChange={(p, r) => {
              setPreset(p);
              if (r.from <= r.to) setRange(r);
            }}
          />
        }
      />
      <Async
        query={dashboard}
        skeleton={
          <div className="space-y-6">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        }
      >
        {(d) => (
          <div
            className={cn("space-y-6 transition-opacity", dashboard.isPlaceholderData && "opacity-60")}
            aria-busy={dashboard.isPlaceholderData}
          >
            {d.metrics.impressions.value === null && (
              <Notice
                title="No delivery in this period"
                action={
                  <Button asChild size="sm">
                    <Link href="/campaigns/new">
                      <Plus /> New campaign
                    </Link>
                  </Button>
                }
              >
                Results appear after an advertising provider confirms a campaign is running. Try a longer date
                range, or start a campaign.
              </Notice>
            )}
            <Panel>
              <dl className="grid sm:grid-cols-2 xl:grid-cols-4 [&>div]:border-line max-sm:[&>div+div]:border-t sm:max-xl:[&>div:nth-child(even)]:border-l sm:max-xl:[&>div:nth-child(n+3)]:border-t xl:[&>div+div]:border-l">
                {headline.map((k) => (
                  <MetricHeadline key={k} metric={d.metrics[k]} {...metricInfo[k]} />
                ))}
              </dl>
              <div className="grid gap-x-14 gap-y-5 border-t border-line bg-canvas/60 px-5 py-4 md:grid-cols-2">
                {ledger.map((g) => (
                  <section key={g.title} aria-label={g.title}>
                    <h2 className="mb-1 text-[0.8125rem] font-semibold">{g.title}</h2>
                    <dl>
                      {g.keys.map((k) => (
                        <MetricRow key={k} metric={d.metrics[k]} {...metricInfo[k]} />
                      ))}
                    </dl>
                  </section>
                ))}
              </div>
              <ProvenanceLegend className="border-t border-line px-5 py-3" />
            </Panel>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
              <TrendPanel data={d} />
              <Alerts alerts={d.alerts} />
            </div>

            <Panel>
              <PanelHeader
                title="Campaigns and budget pacing"
                description="The line on each bar marks where spending should be today. Results count from each campaign's start."
                actions={
                  <Button asChild size="sm">
                    <Link href="/campaigns/new">
                      <Plus /> New campaign
                    </Link>
                  </Button>
                }
              />
              <Async query={campaigns}>
                {(list) =>
                  running(list).length ? (
                    <CampaignTable campaigns={running(list)} />
                  ) : (
                    <EmptyState icon={<Tv />} title="No campaigns are running">
                      Start one to see its pacing here.
                    </EmptyState>
                  )
                }
              </Async>
            </Panel>

            <Geography data={d} />
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
              <RecentLeads />
              <div className="grid gap-6">
                <Weather />
                <Commercials />
              </div>
            </div>
          </div>
        )}
      </Async>
    </>
  );
}
