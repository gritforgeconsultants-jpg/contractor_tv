"use client";
import { Button, Field, Slider, cn } from "@ctv/ui";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { monthlyCost, plans } from "@/data/plans";
import { formatMoney, formatMoneyRounded, formatPercent } from "@/lib/format";

export function Pricing() {
  const [media, setMedia] = useState(300_000);
  const costs = plans.map((p) => monthlyCost(p, media));
  const cheapest = Math.min(...costs.map((c) => c.totalCents));
  return (
    <>
      <Field group label={`Monthly advertising budget: ${formatMoneyRounded(media)}`} className="max-w-xl">
        <Slider
          label="Monthly advertising budget in dollars"
          value={[media / 100]}
          min={1500}
          max={20000}
          step={500}
          onValueChange={([v]) => setMedia((v ?? 0) * 100)}
        />
      </Field>
      <div className="mt-8 grid overflow-hidden rounded-xl border border-line bg-surface shadow-panel lg:grid-cols-3">
        {plans.map((p, i) => {
          const c = costs[i]!;
          return (
            <div
              key={p.id}
              className="flex flex-col border-line p-6 max-lg:border-t max-lg:first:border-t-0 lg:border-l lg:first:border-l-0"
            >
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="mt-2">
                <span className="font-display text-3xl font-semibold">{formatMoney(p.monthlyCents)}</span>{" "}
                <span className="text-ink-2">a month</span>
              </p>
              <p className="text-sm text-ink-2">plus {p.platformFeePercent}% of advertising spend</p>
              <ul className="my-5 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" /> {f}
                  </li>
                ))}
              </ul>
              <dl className="mt-auto border-t border-line pt-4 text-sm" aria-live="polite">
                {[
                  ["Ad time", media],
                  ["Plan", p.monthlyCents],
                  ["Platform fee", c.feeCents],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between py-1 text-ink-2">
                    <dt>{k}</dt>
                    <dd className="tabular-nums">{formatMoneyRounded(Number(v))}</dd>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-base font-semibold">
                  <dt>Total a month</dt>
                  <dd className="tabular-nums">{formatMoneyRounded(c.totalCents)}</dd>
                </div>
              </dl>
              <p
                className={cn(
                  "mt-1 text-sm",
                  c.totalCents === cheapest ? "font-semibold text-positive" : "text-ink-3",
                )}
              >
                {formatPercent(c.mediaShare, 0)} goes to ad time
                {c.totalCents === cheapest && ". Lowest total at this budget."}
              </p>
              <Button asChild className="mt-5" variant={c.totalCents === cheapest ? "primary" : "secondary"}>
                <Link href="/signup">Start with {p.name}</Link>
              </Button>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-ink-3">
        Proposed pricing, not a final offer. Extra commercials and taxes are not included. You approve an
        itemized total before any campaign is submitted.
      </p>
    </>
  );
}
