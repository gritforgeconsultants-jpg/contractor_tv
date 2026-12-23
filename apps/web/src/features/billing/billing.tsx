"use client";
import {
  SpendingLimits,
  type BillingOverview,
  type ChargeKind,
  type Plan,
  type Transaction,
} from "@ctv/contracts";
import {
  Badge,
  Button,
  CheckField,
  Dialog,
  EmptyState,
  Field,
  Input,
  Meter,
  MoneyInput,
  Notice,
  Panel,
  PanelHeader,
  Table,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type Tone,
} from "@ctv/ui";
import { Check, CreditCard, Plus, Receipt } from "lucide-react";
import { useState } from "react";
import { Async } from "@/components/async";
import { Facts, PageHeader } from "@/components/page";
import { formatDate, formatMoney, formatMoneyRounded } from "@/lib/format";
import { useAction, useBilling } from "@/services/queries";

const kindLabel: Record<ChargeKind, string> = {
  subscription: "Subscription",
  media: "Advertising",
  platform_fee: "Platform fee",
  production: "Production",
  credit: "Credit",
};
const txTone: Record<Transaction["status"], Tone> = {
  paid: "positive",
  pending: "neutral",
  failed: "critical",
  refunded: "neutral",
};
const subscriptionLabel = {
  trialing: "Free trial",
  active: "Active",
  past_due: "Payment overdue",
  canceled: "Canceled",
};
const color: Record<string, string> = {
  media: "#1f5eff",
  platform_fee: "#059669",
  production: "#c2570c",
  subscription: "#8b5cf6",
};

function MonthToDate({ b }: { b: BillingOverview }) {
  const m = b.monthToDate;
  const parts = [
    { key: "media", label: "Advertising", cents: m.mediaCents },
    { key: "platform_fee", label: "Platform fees", cents: m.platformFeeCents },
    { key: "production", label: "Production", cents: m.productionCents },
    { key: "subscription", label: "Subscription", cents: m.subscriptionCents },
  ];
  const total = parts.reduce((s, p) => s + p.cents, 0);
  return (
    <Panel className="p-5">
      <h2 className="text-sm text-ink-2">This month so far</h2>
      <p className="mt-1 font-display text-3xl font-semibold tracking-tight">{formatMoney(total)}</p>
      {total > 0 && (
        <div className="mt-4 flex h-2.5 gap-0.5" aria-hidden="true">
          {parts
            .filter((p) => p.cents)
            .map((p) => (
              <span
                key={p.key}
                className="rounded-sm"
                style={{ flexGrow: p.cents, background: color[p.key] }}
              />
            ))}
        </div>
      )}
      <dl className="mt-4 text-sm">
        {parts.map((p) => (
          <div
            key={p.key}
            className="flex items-center justify-between border-t border-line py-2 first:border-t-0"
          >
            <dt className="flex items-center gap-2 text-ink-2">
              <span className="size-2.5 rounded-sm" style={{ background: color[p.key] }} aria-hidden="true" />
              {p.label}
            </dt>
            <dd className="font-medium tabular-nums">{formatMoney(p.cents)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function Limits({ b }: { b: BillingOverview }) {
  const [draft, setDraft] = useState(b.limits);
  const [error, setError] = useState<string>();
  const save = useAction((api, v: SpendingLimits) => api.billing.updateLimits(v), {
    success: "Spending limit saved.",
  });
  const used = b.monthToDate.mediaCents;
  const ratio = used / b.limits.monthlyMediaCapCents;
  return (
    <Panel className="p-5">
      <h2 className="text-[0.9375rem] font-semibold">Spending limit</h2>
      <p className="mt-1 mb-3 text-sm text-ink-2">
        {formatMoneyRounded(used)} of {formatMoneyRounded(b.limits.monthlyMediaCapCents)} advertising spend
        used this month.
      </p>
      <Meter
        value={used}
        max={b.limits.monthlyMediaCapCents}
        marker={(b.limits.monthlyMediaCapCents * b.limits.alertAtPercent) / 100}
        tone={ratio >= 1 ? "critical" : ratio * 100 >= b.limits.alertAtPercent ? "caution" : "brand"}
        label="Monthly spending limit used"
      />
      <form
        noValidate
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = SpendingLimits.safeParse(draft);
          setError(parsed.success ? undefined : parsed.error.issues[0]?.message);
          if (parsed.success) save.mutate(parsed.data);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Monthly limit" error={error}>
            <MoneyInput
              value={draft.monthlyMediaCapCents || null}
              onChange={(v) => setDraft({ ...draft, monthlyMediaCapCents: v ?? 0 })}
            />
          </Field>
          <Field label="Alert me at (percent)">
            <Input
              type="number"
              min={10}
              max={100}
              value={draft.alertAtPercent}
              onChange={(e) => setDraft({ ...draft, alertAtPercent: Number(e.target.value) })}
            />
          </Field>
        </div>
        <CheckField
          label="Pause campaigns when I reach the limit"
          hint="Providers can take a few hours to stop, so spending may run slightly over."
          checked={draft.pauseAtCap}
          onCheckedChange={(pauseAtCap) => setDraft({ ...draft, pauseAtCap })}
        />
        <Button type="submit" variant="secondary" loading={save.isPending}>
          Save limit
        </Button>
      </form>
    </Panel>
  );
}

function Plans({ b }: { b: BillingOverview }) {
  const [target, setTarget] = useState<Plan | null>(null);
  const [canceling, setCanceling] = useState(false);
  const current = b.plans.find((p) => p.id === b.subscription.planId)!;
  const change = useAction((api, planId: string) => api.billing.changePlan({ planId }), {
    success: "Plan changed.",
    onSuccess: () => setTarget(null),
  });
  const cancel = useAction((api, v: boolean) => api.billing.setCancellation({ cancel: v }), {
    success: (r) =>
      r.subscription.cancelAtPeriodEnd
        ? "Your plan will end at the close of this period."
        : "Your plan will renew as usual.",
    onSuccess: () => setCanceling(false),
  });
  const s = b.subscription;
  return (
    <Panel>
      <PanelHeader
        title="Subscription"
        description={`${current.name} plan, ${subscriptionLabel[s.status].toLowerCase()}. ${s.cancelAtPeriodEnd ? "Ends" : s.status === "trialing" ? "Trial ends" : "Renews"} ${formatDate(s.renewsAt)}.`}
        actions={
          s.cancelAtPeriodEnd ? (
            <Button size="sm" loading={cancel.isPending} onClick={() => cancel.mutate(false)}>
              Keep my plan
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setCanceling(true)}>
              Cancel plan
            </Button>
          )
        }
      />
      <div className="grid border-t border-line md:grid-cols-3">
        {b.plans.map((p) => {
          const on = p.id === current.id;
          return (
            <div
              key={p.id}
              className="flex flex-col border-line p-5 max-md:border-t max-md:first:border-t-0 md:border-l md:first:border-l-0"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                {p.name} {on && <Badge tone="brand">Current</Badge>}
              </h3>
              <p className="mt-1">
                <span className="font-display text-xl font-semibold">{formatMoney(p.monthlyCents)}</span>{" "}
                <span className="text-sm text-ink-3">a month</span>
              </p>
              <p className="text-sm text-ink-2">plus {p.platformFeePercent}% of advertising spend</p>
              <ul className="mt-3 mb-4 space-y-1.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" /> {f}
                  </li>
                ))}
              </ul>
              <Button className="mt-auto" variant="secondary" disabled={on} onClick={() => setTarget(p)}>
                {on ? "Your plan" : `Switch to ${p.name}`}
              </Button>
            </div>
          );
        })}
      </div>
      <Dialog
        open={Boolean(target)}
        onOpenChange={() => setTarget(null)}
        title={`Switch to ${target?.name}?`}
        footer={
          <Button loading={change.isPending} onClick={() => target && change.mutate(target.id)}>
            Switch plan
          </Button>
        }
      >
        {target && (
          <Facts
            items={[
              [
                "Monthly price",
                `${formatMoney(current.monthlyCents)} to ${formatMoney(target.monthlyCents)}`,
              ],
              ["Platform fee", `${current.platformFeePercent}% to ${target.platformFeePercent}%`],
              ["StormWatch", target.stormWatch ? "Included" : "Not included. Your triggers stop."],
              [
                "Breaks even at",
                target.monthlyCents > current.monthlyCents
                  ? `${formatMoneyRounded(((target.monthlyCents - current.monthlyCents) / (current.platformFeePercent - target.platformFeePercent)) * 100)} monthly ad spend, on fees alone`
                  : "Not applicable",
              ],
            ]}
          />
        )}
      </Dialog>
      <Dialog
        open={canceling}
        onOpenChange={setCanceling}
        title="Cancel your plan?"
        description={`You keep access until ${formatDate(s.renewsAt)}. Campaigns stop then. Your leads and commercials stay available to download for 90 days.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCanceling(false)}>
              Keep my plan
            </Button>
            <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate(true)}>
              Cancel plan
            </Button>
          </>
        }
      />
    </Panel>
  );
}

function Methods({ b }: { b: BillingOverview }) {
  const add = useAction((api) => api.billing.addPaymentMethod(), {
    success: ({ hostedUrl }) =>
      hostedUrl ? "Opening secure payment page…" : "Demo card added. No real card is stored.",
    onSuccess: ({ hostedUrl }) => {
      if (hostedUrl) window.location.assign(hostedUrl);
    },
  });
  const makeDefault = useAction((api, id: string) => api.billing.setDefaultMethod({ id }), {
    success: "Default card updated.",
  });
  const remove = useAction((api, id: string) => api.billing.removeMethod({ id }), {
    success: "Card removed.",
  });
  return (
    <Panel>
      <PanelHeader
        title="Payment methods"
        actions={
          <Button size="sm" variant="secondary" loading={add.isPending} onClick={() => add.mutate(undefined)}>
            <Plus /> Add a card
          </Button>
        }
      />
      {b.paymentMethods.length === 0 ? (
        <EmptyState icon={<CreditCard />} title="No card on file">
          You need one before you can submit a campaign.
        </EmptyState>
      ) : (
        <ul>
          {b.paymentMethods.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 text-sm"
            >
              <CreditCard className="size-5 text-ink-3" aria-hidden="true" />
              <span className="mr-auto">
                <span className="font-semibold">
                  {p.brand} ending {p.last4}
                </span>
                <span className="block text-[0.8125rem] text-ink-3">
                  Expires {String(p.expMonth).padStart(2, "0")}/{p.expYear}
                </span>
              </span>
              {p.isDefault ? (
                <Badge tone="brand">Default</Badge>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Make ${p.brand} ending ${p.last4} the default`}
                    onClick={() => makeDefault.mutate(p.id)}
                  >
                    Make default
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${p.brand} ending ${p.last4}`}
                    onClick={() => remove.mutate(p.id)}
                  >
                    Remove
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-line px-5 py-3 text-[0.8125rem] text-ink-3">
        Cards are entered on our payment processor&apos;s page. ContractorTV never sees the number.
      </p>
    </Panel>
  );
}

function History({ b }: { b: BillingOverview }) {
  const [openId, setOpen] = useState<string | null>(null);
  const invoice = b.invoices.find((i) => i.id === openId);
  return (
    <Panel>
      <Tabs defaultValue="invoices">
        <TabsList className="px-5 pt-2">
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
        </TabsList>
        <TabsContent value="invoices">
          {b.invoices.length === 0 ? (
            <EmptyState icon={<Receipt />} title="No invoices yet">
              Your first one arrives at the end of the month you start advertising.
            </EmptyState>
          ) : (
            <Table caption="Invoices">
              <thead>
                <tr>
                  <th scope="col">Invoice</th>
                  <th scope="col">Period</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {b.invoices.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <button
                        type="button"
                        className="min-h-6 font-semibold text-brand hover:underline"
                        onClick={() => setOpen(i.id)}
                      >
                        {i.number}
                      </button>
                    </td>
                    <td>{formatDate(i.periodStart, { month: "long", year: "numeric" })}</td>
                    <td>
                      <Badge
                        tone={
                          i.status === "paid" ? "positive" : i.status === "past_due" ? "critical" : "neutral"
                        }
                      >
                        {{ paid: "Paid", open: "Open", past_due: "Overdue", void: "Void" }[i.status]}
                      </Badge>
                    </td>
                    <td className="text-right font-medium tabular-nums">{formatMoney(i.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </TabsContent>
        <TabsContent value="transactions">
          {b.transactions.length === 0 ? (
            <EmptyState title="No transactions yet" />
          ) : (
            <Table caption="Transactions">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Description</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {b.transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap">{formatDate(t.date)}</td>
                    <td>{kindLabel[t.kind]}</td>
                    <td>{t.description}</td>
                    <td>
                      <Badge tone={txTone[t.status]} className="capitalize">
                        {t.status}
                      </Badge>
                    </td>
                    <td className="text-right font-medium tabular-nums">{formatMoney(t.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </TabsContent>
      </Tabs>
      <Dialog
        open={Boolean(invoice)}
        onOpenChange={() => setOpen(null)}
        title={`Invoice ${invoice?.number}`}
        description={invoice && `${formatDate(invoice.periodStart)} to ${formatDate(invoice.periodEnd)}`}
        footer={
          <Button variant="secondary" onClick={() => window.print()}>
            Print
          </Button>
        }
      >
        {invoice && (
          <>
            <Facts items={invoice.lines.map((l) => [l.description, formatMoney(l.amountCents)])} />
            <p className="flex justify-between border-t border-line-strong pt-3 font-semibold">
              Total <span>{formatMoney(invoice.totalCents)}</span>
            </p>
          </>
        )}
      </Dialog>
    </Panel>
  );
}

export function BillingScreen() {
  const query = useBilling();
  return (
    <>
      <PageHeader
        title="Billing"
        description="Advertising spend goes to ad time. Fees and production are always listed separately."
      />
      <Async query={query}>
        {(b) => (
          <div className="space-y-6">
            {b.subscription.status === "past_due" && (
              <Notice tone="critical" title="Your last payment failed">
                Update your card to keep campaigns running.
              </Notice>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
              <MonthToDate b={b} />
              <Limits b={b} />
            </div>
            <Plans b={b} />
            <Methods b={b} />
            <History b={b} />
          </div>
        )}
      </Async>
    </>
  );
}
