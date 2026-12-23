"use client";
import type {
  AdminCustomer,
  AdminOverview,
  FailedJob,
  Reconciliation,
  SupportTicket,
  WeatherActivation,
} from "@ctv/contracts";
import {
  Badge,
  Button,
  CheckField,
  Dialog,
  EmptyState,
  Field,
  Input,
  Notice,
  Panel,
  PanelHeader,
  Select,
  Switch,
  Table,
  Textarea,
  type Tone,
} from "@ctv/ui";
import { ArrowRight, CirclePause, CirclePlay, CircleCheck } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Async } from "@/components/async";
import { Facts, PageHeader } from "@/components/page";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatMoneyRounded,
  formatPercent,
  formatRelative,
} from "@/lib/format";
import { industryLabel } from "@/lib/labels";
import { useAction, useAdmin } from "@/services/queries";
import { CampaignApprovals, CreativeApprovals } from "./reviews";

const RevenueChart = dynamic(() => import("./revenue-chart"), { ssr: false });
const monthName = (m: string) => formatDate(`${m}-01`, { month: "short", year: "numeric" });
const customerTone: Record<AdminCustomer["status"], Tone> = {
  active: "positive",
  trialing: "brand",
  past_due: "critical",
  suspended: "neutral",
};
const customerLabel: Record<AdminCustomer["status"], string> = {
  active: "Active",
  trialing: "Trial",
  past_due: "Overdue",
  suspended: "Suspended",
};
const jobLabel: Record<FailedJob["type"], string> = {
  creative_render: "Commercial render",
  provider_submit: "Provider submission",
  report_sync: "Report sync",
  weather_poll: "Weather check",
  invoice_sync: "Invoice sync",
};

function Overview({ d }: { d: AdminOverview }) {
  const queue: { label: string; n: number; href: string; detail: string }[] = [
    {
      label: "Campaigns to approve",
      n: d.campaignReviews.length,
      href: "/admin/campaigns",
      detail: d.campaignReviews[0]
        ? `Oldest submitted ${formatRelative(d.campaignReviews[0].submittedAt)}`
        : "Queue is clear",
    },
    {
      label: "Commercials to review",
      n: d.creativeReviews.length,
      href: "/admin/creatives",
      detail: "Claims, rights and quality",
    },
    {
      label: "Open support requests",
      n: d.tickets.filter((t) => t.status === "open").length,
      href: "/admin/support",
      detail: `${d.tickets.filter((t) => t.status === "open" && t.priority === "high").length} high priority`,
    },
    {
      label: "Failed jobs",
      n: d.jobs.filter((j) => j.status === "failed").length,
      href: "/admin/jobs",
      detail: "Need a person to look",
    },
    {
      label: "Spend variances",
      n: d.reconciliation.filter((r) => r.status === "variance").length,
      href: "/admin/reconciliation",
      detail: "Billed and invoiced do not match",
    },
  ];
  const latest = d.revenue.at(-1);
  const income = latest ? latest.subscriptionCents + latest.platformFeeCents + latest.productionCents : 0;
  return (
    <>
      <PageHeader title="Overview" description="What needs a person today." />
      {d.automationHalted && (
        <Notice
          tone="critical"
          className="mb-6"
          title="Weather automation is halted for every customer"
          action={
            <Button asChild size="sm" variant="secondary">
              <Link href="/admin/weather">Review</Link>
            </Button>
          }
        />
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel>
          <PanelHeader title="Work queue" />
          <ul>
            {queue.map((q) => (
              <li key={q.href} className="border-t border-line">
                <Link href={q.href} className="flex items-center gap-4 px-5 py-3 hover:bg-canvas">
                  <span className="w-8 font-display text-xl font-semibold tabular-nums">{q.n}</span>
                  <span className="flex-1 text-sm">
                    <span className="block font-semibold">{q.label}</span>
                    <span className="text-ink-3">{q.detail}</span>
                  </span>
                  <ArrowRight className="size-4 text-ink-3" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel className="px-5 py-4">
          <h2 className="text-[0.9375rem] font-semibold">This month</h2>
          <Facts
            items={[
              ["Active customers", d.customers.filter((c) => c.status === "active").length],
              [
                "Media under management",
                formatMoneyRounded(d.customers.reduce((s, c) => s + c.mediaSpendMtdCents, 0)),
              ],
              ["Revenue", formatMoneyRounded(income)],
              [
                "Gross margin",
                latest && income ? formatPercent((income - latest.costCents) / income, 0) : "Not available",
              ],
            ]}
          />
        </Panel>
      </div>
      <Panel className="mt-6">
        <PanelHeader title="Recent activity" />
        <AuditTable d={{ ...d, audit: d.audit.slice(0, 6) }} />
      </Panel>
    </>
  );
}

function Customers({ d }: { d: AdminOverview }) {
  const [q, setQ] = useState("");
  const [target, setTarget] = useState<AdminCustomer | null>(null);
  const setStatus = useAction(
    (api, v: { id: string; status: "active" | "suspended" }) => api.admin.setCustomerStatus(v),
    { success: "Customer updated.", onSuccess: () => setTarget(null) },
  );
  const list = d.customers.filter((c) =>
    [c.businessName, c.location, c.ownerEmail].some((v) => v.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const next = target?.status === "suspended" ? "active" : "suspended";
  return (
    <>
      <PageHeader title="Customers" />
      <Panel>
        <div className="p-4">
          <Input
            type="search"
            aria-label="Search customers"
            placeholder="Business, city or email"
            className="max-w-sm"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {list.length ? (
          <Table caption="Customers" className="min-w-[52rem]">
            <thead>
              <tr>
                <th scope="col">Business</th>
                <th scope="col">Trade</th>
                <th scope="col">Plan</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  Media this month
                </th>
                <th scope="col">Joined</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className="font-semibold">{c.businessName}</span>
                    <span className="block text-[0.8125rem] text-ink-3">{c.location}</span>
                  </td>
                  <td>{industryLabel[c.industry]}</td>
                  <td>{c.planName}</td>
                  <td>
                    <Badge tone={customerTone[c.status]}>{customerLabel[c.status]}</Badge>
                  </td>
                  <td className="text-right tabular-nums">{formatMoneyRounded(c.mediaSpendMtdCents)}</td>
                  <td className="whitespace-nowrap">{formatDate(c.joinedAt)}</td>
                  <td className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setTarget(c)}>
                      {c.status === "suspended" ? "Reactivate" : "Suspend"}
                      <span className="sr-only"> {c.businessName}</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No customers match" />
        )}
      </Panel>
      <Dialog
        open={Boolean(target)}
        onOpenChange={() => setTarget(null)}
        title={`${next === "suspended" ? "Suspend" : "Reactivate"} ${target?.businessName}?`}
        description={
          next === "suspended"
            ? "Their campaigns stop and they lose access until reactivated."
            : "They regain access. Campaigns stay paused until they resume them."
        }
        footer={
          <Button
            variant={next === "suspended" ? "danger" : "primary"}
            loading={setStatus.isPending}
            onClick={() => target && setStatus.mutate({ id: target.id, status: next })}
          >
            {next === "suspended" ? "Suspend customer" : "Reactivate customer"}
          </Button>
        }
      />
    </>
  );
}

function Providers({ d }: { d: AdminOverview }) {
  return (
    <>
      <PageHeader
        title="Ad providers"
        description="Demo providers. No real advertising partner is connected."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {d.providers.map(({ provider: p, ...h }) => (
          <Panel key={p.id} className="px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold">{p.name}</h2>
              <Badge
                tone={
                  p.status === "operational" ? "positive" : p.status === "degraded" ? "caution" : "critical"
                }
              >
                {
                  {
                    operational: "Operating",
                    degraded: "Slow",
                    down: "Down",
                    not_connected: "Not connected",
                  }[p.status]
                }
              </Badge>
            </div>
            <p className="mt-1 mb-2 text-sm text-ink-2">{h.message}</p>
            <Facts
              items={[
                ["Last sync", h.lastSyncAt ? formatRelative(h.lastSyncAt) : "Never"],
                ["Response time", h.latencyMs === null ? "Not available" : `${h.latencyMs} ms`],
                ["Error rate", h.errorRatePercent === null ? "Not available" : `${h.errorRatePercent}%`],
                ["Targeting", p.capabilities.targeting.join(", ")],
                [
                  "Exclusions, times of day, audiences",
                  [p.capabilities.exclusions, p.capabilities.dayparting, p.capabilities.audiences]
                    .map((x) => (x ? "Yes" : "No"))
                    .join(", "),
                ],
                ["Monthly minimum", formatMoney(p.capabilities.minimumMonthlyMediaCents)],
              ]}
            />
          </Panel>
        ))}
      </div>
    </>
  );
}

const recTone: Record<Reconciliation["status"], Tone> = {
  matched: "positive",
  variance: "critical",
  awaiting_invoice: "neutral",
  resolved: "brand",
};
const recLabel: Record<Reconciliation["status"], string> = {
  matched: "Matched",
  variance: "Variance",
  awaiting_invoice: "Awaiting invoice",
  resolved: "Resolved",
};
function ReconciliationScreen({ d }: { d: AdminOverview }) {
  const [target, setTarget] = useState<Reconciliation | null>(null);
  const [note, setNote] = useState("");
  const resolve = useAction((api, v: { id: string; note: string }) => api.admin.resolveReconciliation(v), {
    success: "Variance resolved.",
    onSuccess: () => {
      setTarget(null);
      setNote("");
    },
  });
  return (
    <>
      <PageHeader
        title="Media spend reconciliation"
        description="What customers were billed for media, against what providers invoiced us."
      />
      <Panel>
        <Table caption="Media reconciliation" className="min-w-[48rem]">
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Provider</th>
              <th scope="col" className="text-right">
                Billed to customers
              </th>
              <th scope="col" className="text-right">
                Invoiced to us
              </th>
              <th scope="col" className="text-right">
                Variance
              </th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {d.reconciliation.map((r) => (
              <tr key={r.id}>
                <td>{monthName(r.month)}</td>
                <td>{r.providerName}</td>
                <td className="text-right tabular-nums">{formatMoney(r.billedToCustomersCents)}</td>
                <td className="text-right tabular-nums">
                  {r.status === "awaiting_invoice" ? "Pending" : formatMoney(r.providerInvoicedCents)}
                </td>
                <td className="text-right font-medium tabular-nums">
                  {r.status === "awaiting_invoice" ? "Pending" : formatMoney(r.varianceCents)}
                </td>
                <td>
                  <Badge tone={recTone[r.status]}>{recLabel[r.status]}</Badge>
                </td>
                <td className="text-right">
                  {r.status === "variance" && (
                    <Button size="sm" variant="secondary" onClick={() => setTarget(r)}>
                      Resolve
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
      <Dialog
        open={Boolean(target)}
        onOpenChange={() => setTarget(null)}
        title="Resolve this variance"
        description={target ? `${formatMoney(target.varianceCents)} with ${target.providerName}` : undefined}
        footer={
          <Button
            loading={resolve.isPending}
            onClick={() => target && resolve.mutate({ id: target.id, note })}
          >
            Mark resolved
          </Button>
        }
      >
        <Field label="How was it resolved?" hint="Kept in the audit log.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Dialog>
    </>
  );
}

function Revenue({ d }: { d: AdminOverview }) {
  return (
    <>
      <PageHeader
        title="Revenue and margin"
        description="Media spend passes through to providers and is not counted as revenue."
      />
      <Panel>
        <PanelHeader title="Revenue by month" />
        <div className="px-5 pb-5">
          <RevenueChart data={d.revenue} />
        </div>
        <Table caption="Revenue by month" className="min-w-[44rem]">
          <thead>
            <tr>
              <th scope="col">Month</th>
              {["Subscriptions", "Platform fees", "Production", "Direct costs", "Gross margin"].map((h) => (
                <th key={h} scope="col" className="text-right">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...d.revenue].reverse().map((r) => {
              const income = r.subscriptionCents + r.platformFeeCents + r.productionCents;
              return (
                <tr key={r.month}>
                  <td>{monthName(r.month)}</td>
                  {[r.subscriptionCents, r.platformFeeCents, r.productionCents, r.costCents].map((v, i) => (
                    <td key={i} className="text-right tabular-nums">
                      {formatMoneyRounded(v)}
                    </td>
                  ))}
                  <td className="text-right font-medium tabular-nums">
                    {income ? formatPercent((income - r.costCents) / income, 0) : "Not available"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Panel>
    </>
  );
}

function Jobs({ d }: { d: AdminOverview }) {
  const retry = useAction((api, id: string) => api.admin.retryJob({ id }), {
    success: "Job retried and completed.",
  });
  return (
    <>
      <PageHeader title="Failed jobs" description="Fix the cause before retrying, or it will fail again." />
      <Panel>
        <Table caption="Failed jobs" className="min-w-[48rem]">
          <thead>
            <tr>
              <th scope="col">Job</th>
              <th scope="col">What went wrong</th>
              <th scope="col">Tries</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {d.jobs.map((j) => (
              <tr key={j.id}>
                <td>
                  <span className="font-semibold">{jobLabel[j.type]}</span>
                  <span className="block text-[0.8125rem] text-ink-3">
                    {j.customerName ?? "All customers"} · {formatRelative(j.failedAt)}
                  </span>
                </td>
                <td className="max-w-md">{j.error}</td>
                <td className="tabular-nums">{j.attempts}</td>
                <td>
                  <Badge
                    tone={
                      j.status === "failed" ? "critical" : j.status === "retrying" ? "caution" : "positive"
                    }
                  >
                    {{ failed: "Failed", retrying: "Retrying", resolved: "Resolved" }[j.status]}
                  </Badge>
                </td>
                <td className="text-right">
                  {j.status === "failed" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={retry.isPending && retry.variables === j.id}
                      onClick={() => retry.mutate(j.id)}
                    >
                      Retry<span className="sr-only"> {jobLabel[j.type]}</span>
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
    </>
  );
}

const outcome: Record<WeatherActivation["outcome"], { label: string; tone: Tone }> = {
  awaiting_approval: { label: "Waiting for customer", tone: "caution" },
  activated: { label: "Sent to provider", tone: "brand" },
  declined: { label: "Declined", tone: "neutral" },
  blocked_by_cap: { label: "Blocked by cap", tone: "critical" },
  blocked_by_pause: { label: "Blocked by pause", tone: "critical" },
};
function Weather({ d }: { d: AdminOverview }) {
  const [confirming, setConfirming] = useState(false);
  const halt = useAction((api, halted: boolean) => api.admin.haltAutomation({ halted }), {
    success: (_) => "Weather automation updated.",
    onSuccess: () => setConfirming(false),
  });
  return (
    <>
      <PageHeader
        title="Weather automation"
        description="Every StormWatch match across all customers."
        actions={
          d.automationHalted ? (
            <Button loading={halt.isPending} onClick={() => halt.mutate(false)}>
              <CirclePlay /> Resume automation
            </Button>
          ) : (
            <Button variant="danger" onClick={() => setConfirming(true)}>
              <CirclePause /> Halt all automation
            </Button>
          )
        }
      />
      {d.automationHalted && (
        <Notice tone="critical" className="mb-6" title="Automation is halted">
          No storm campaign can start for any customer.
        </Notice>
      )}
      <Panel>
        <Table caption="Weather activations" className="min-w-[48rem]">
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Weather</th>
              <th scope="col">Mode</th>
              <th scope="col">Outcome</th>
              <th scope="col" className="text-right">
                Budget
              </th>
              <th scope="col">When</th>
            </tr>
          </thead>
          <tbody>
            {d.weather.map((w) => (
              <tr key={w.id}>
                <td>
                  <span className="font-semibold">{w.customerName}</span>
                  <span className="block text-[0.8125rem] text-ink-3">{w.triggerName}</span>
                </td>
                <td>{w.eventTitle}</td>
                <td>{w.mode === "manual" ? "Asks first" : "Automatic"}</td>
                <td>
                  <Badge tone={outcome[w.outcome].tone}>{outcome[w.outcome].label}</Badge>
                </td>
                <td className="text-right tabular-nums">{formatMoney(w.budgetCents)}</td>
                <td className="whitespace-nowrap">{formatRelative(w.at)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Halt automation for every customer?"
        description="New storm campaigns stop starting right away. Campaigns already with a provider keep running."
        footer={
          <Button variant="danger" loading={halt.isPending} onClick={() => halt.mutate(true)}>
            Halt automation
          </Button>
        }
      />
    </>
  );
}

function Ticket({ t }: { t: SupportTicket }) {
  const [body, setBody] = useState("");
  const [resolve, setResolve] = useState(false);
  const reply = useAction(
    (api, v: { id: string; body: string; resolve: boolean }) => api.admin.replyTicket(v),
    { success: "Reply saved.", onSuccess: () => setBody("") },
  );
  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{t.subject}</h2>
          <p className="text-sm text-ink-3">
            {t.customerName} · {formatRelative(t.createdAt)}
          </p>
        </div>
        <span className="flex gap-2">
          {t.priority === "high" && <Badge tone="critical">High priority</Badge>}
          <Badge tone={t.status === "open" ? "caution" : t.status === "resolved" ? "positive" : "neutral"}>
            {{ open: "Open", waiting: "Waiting on customer", resolved: "Resolved" }[t.status]}
          </Badge>
        </span>
      </div>
      <p className="mt-3 text-sm whitespace-pre-wrap">{t.message}</p>
      {t.replies.map((r) => (
        <div key={r.at} className="mt-3 rounded-lg bg-canvas px-4 py-3 text-sm">
          <p className="text-[0.8125rem] text-ink-3">
            {r.from}, {formatDateTime(r.at)}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{r.body}</p>
        </div>
      ))}
      {t.status !== "resolved" && (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            reply.mutate({ id: t.id, body, resolve });
          }}
        >
          <Field label="Reply">
            <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" size="sm" disabled={!body.trim()} loading={reply.isPending}>
              Send reply
            </Button>
            <CheckField label="Mark as resolved" checked={resolve} onCheckedChange={setResolve} />
          </div>
        </form>
      )}
    </Panel>
  );
}
function Support({ d }: { d: AdminOverview }) {
  const [show, setShow] = useState<"active" | "all">("active");
  const list = d.tickets.filter((t) => show === "all" || t.status !== "resolved");
  return (
    <>
      <PageHeader
        title="Support requests"
        actions={
          <Select
            aria-label="Show"
            className="w-44"
            value={show}
            onChange={(e) => setShow(e.target.value as typeof show)}
          >
            <option value="active">Not resolved</option>
            <option value="all">All requests</option>
          </Select>
        }
      />
      <div className="max-w-3xl space-y-5">
        {list.length ? (
          list.map((t) => <Ticket key={t.id} t={t} />)
        ) : (
          <Panel>
            <EmptyState icon={<CircleCheck />} title="No open requests" />
          </Panel>
        )}
      </div>
    </>
  );
}

function AuditTable({ d }: { d: AdminOverview }) {
  return (
    <Table caption="Audit log" className="min-w-[40rem]">
      <thead>
        <tr>
          <th scope="col">When</th>
          <th scope="col">Who</th>
          <th scope="col">Action</th>
          <th scope="col">Item</th>
        </tr>
      </thead>
      <tbody>
        {d.audit.map((a) => (
          <tr key={a.id}>
            <td className="whitespace-nowrap">{formatDateTime(a.at)}</td>
            <td>{a.actor}</td>
            <td className="font-medium">{a.action}</td>
            <td>{a.target}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
function Audit({ d }: { d: AdminOverview }) {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const audit = d.audit.filter((a) =>
    [a.actor, a.action, a.target].some((v) => v.toLowerCase().includes(term)),
  );
  return (
    <>
      <PageHeader title="Audit log" description="Entries cannot be edited or deleted." />
      <Panel>
        <div className="p-4">
          <Input
            type="search"
            aria-label="Search audit log"
            placeholder="Person, action or item"
            className="max-w-sm"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {audit.length ? <AuditTable d={{ ...d, audit }} /> : <EmptyState title="No entries match" />}
      </Panel>
    </>
  );
}

function Flags({ d }: { d: AdminOverview }) {
  const set = useAction((api, v: { key: string; enabled: boolean }) => api.admin.setFlag(v), {
    success: "Flag updated.",
  });
  return (
    <>
      <PageHeader
        title="Feature flags"
        description="In demonstration mode, flags are recorded but do not change the app."
      />
      <Panel>
        <ul>
          {d.flags.map((f) => (
            <li
              key={f.key}
              className="flex items-center gap-4 border-t border-line px-5 py-4 first:border-t-0"
            >
              <div className="min-w-0 flex-1">
                <label htmlFor={`flag-${f.key}`} className="text-sm font-semibold">
                  {f.description}
                </label>
                <p className="mt-0.5 text-[0.8125rem] text-ink-3">
                  <code>{f.key}</code> ·{" "}
                  {{ internal: "Staff only", beta: "Beta customers", everyone: "Everyone" }[f.audience]}
                </p>
              </div>
              <Switch
                id={`flag-${f.key}`}
                checked={f.enabled}
                onCheckedChange={(enabled) => set.mutate({ key: f.key, enabled })}
              />
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

const screens = {
  overview: Overview,
  campaigns: CampaignApprovals,
  creatives: CreativeApprovals,
  customers: Customers,
  providers: Providers,
  reconciliation: ReconciliationScreen,
  revenue: Revenue,
  jobs: Jobs,
  weather: Weather,
  support: Support,
  audit: Audit,
  flags: Flags,
} satisfies Record<string, (p: { d: AdminOverview }) => ReactNode>;
export function AdminScreen({ name }: { name: keyof typeof screens }) {
  const Screen = screens[name];
  return <Async query={useAdmin()}>{(d) => <Screen d={d} />}</Async>;
}
