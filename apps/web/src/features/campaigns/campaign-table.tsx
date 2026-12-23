import type { Campaign } from "@ctv/contracts";
import { Meter, ProvenanceBadge, Table } from "@ctv/ui";
import Link from "next/link";
import { CampaignStatusBadge } from "@/components/status";
import { today } from "@/lib/dates";
import {
  formatMetricValue,
  formatMoney,
  formatMoneyRounded,
  formatShortDate,
  type MetricFormat,
} from "@/lib/format";
import { objectiveLabel } from "@/lib/labels";

export function paceState(p: NonNullable<Campaign["pacing"]>): { label: string; tone: "brand" | "caution" } {
  if (p.expectedCents < 1000) return { label: "Just started", tone: "brand" };
  const ratio = p.spentCents / p.expectedCents;
  if (ratio > 1.15) return { label: "Ahead of pace", tone: "caution" };
  if (ratio < 0.85) return { label: "Behind pace", tone: "caution" };
  return { label: "On pace", tone: "brand" };
}

function dateNote(c: Campaign): string {
  if (c.startDate > today()) return `Starts ${formatShortDate(c.startDate)}`;
  if (c.endDate) return `${c.endDate < today() ? "Ended" : "Ends"} ${formatShortDate(c.endDate)}`;
  return `Started ${formatShortDate(c.startDate)}`;
}

function Cell({
  campaign,
  k,
  format,
}: {
  campaign: Campaign;
  k: keyof Campaign["metrics"];
  format: MetricFormat;
}) {
  const m = campaign.metrics[k];
  if (m.value === null)
    return (
      <td className="text-right text-ink-3">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Not available</span>
      </td>
    );
  return (
    <td className="text-right">
      <span className="block font-medium tabular-nums">{formatMetricValue(m.value, format)}</span>
      <ProvenanceBadge kind={m.provenance} source={m.source} />
    </td>
  );
}

export function CampaignTable({ campaigns }: { campaigns: Campaign[] }) {
  return (
    <Table caption="Campaigns" className="min-w-[52rem]">
      <thead>
        <tr>
          <th scope="col">Campaign</th>
          <th scope="col">Status</th>
          <th scope="col">This month</th>
          <th scope="col" className="text-right">
            Spend
          </th>
          <th scope="col" className="text-right">
            Impressions
          </th>
          <th scope="col" className="text-right">
            Completion
          </th>
          <th scope="col" className="text-right">
            Leads
          </th>
          <th scope="col" className="text-right">
            Cost per lead
          </th>
        </tr>
      </thead>
      <tbody>
        {campaigns.map((c) => (
          <tr key={c.id} className="hover:bg-canvas/60">
            <td>
              <Link href={`/campaigns/${c.id}`} className="font-semibold hover:underline">
                {c.name}
              </Link>
              <span className="block text-[0.8125rem] text-ink-3">{objectiveLabel[c.objective]}</span>
            </td>
            <td>
              <CampaignStatusBadge campaign={c} />
            </td>
            <td className="w-52">
              {c.pacing ? (
                <>
                  <Meter
                    value={c.pacing.spentCents}
                    max={c.pacing.budgetCents}
                    marker={c.pacing.expectedCents}
                    tone={paceState(c.pacing).tone}
                    label={`${c.name}: ${formatMoneyRounded(c.pacing.spentCents)} spent of ${formatMoneyRounded(c.pacing.budgetCents)}`}
                  />
                  <span className="mt-1.5 block text-xs text-ink-3">
                    {formatMoneyRounded(c.pacing.spentCents)} of {formatMoneyRounded(c.pacing.budgetCents)} ·{" "}
                    {paceState(c.pacing).label}
                  </span>
                </>
              ) : (
                <span className="text-[0.8125rem] text-ink-3">
                  {formatMoney(c.mediaBudgetCents)}
                  {c.budgetType === "monthly" ? " a month" : " total"}
                  <span className="block">{dateNote(c)}</span>
                </span>
              )}
            </td>
            <Cell campaign={c} k="mediaSpend" format="moneyRounded" />
            <Cell campaign={c} k="impressions" format="count" />
            <Cell campaign={c} k="completionRate" format="percent" />
            <Cell campaign={c} k="leads" format="count" />
            <Cell campaign={c} k="costPerLead" format="moneyRounded" />
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
