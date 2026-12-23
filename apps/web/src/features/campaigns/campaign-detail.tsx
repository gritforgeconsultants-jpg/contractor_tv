"use client";
import type { Campaign } from "@ctv/contracts";
import { Button, Meter, Notice, Panel, PanelHeader, cn } from "@ctv/ui";
import { ArrowLeft, Check, Copy, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AreaMap } from "@/components/area-map";
import { Async } from "@/components/async";
import { MetricHeadline } from "@/components/metric";
import { Facts, PageHeader } from "@/components/page";
import { CampaignStatusBadge } from "@/components/status";
import { SimplePlayer } from "@/features/studio/player";
import { formatDate, formatDateTime, formatMoney, formatMoneyRounded, formatPhone } from "@/lib/format";
import { areaLabel } from "@/lib/geo";
import { campaignStatus, daypartLabel, objectiveLabel } from "@/lib/labels";
import {
  useAction,
  useAssets,
  useAudiences,
  useCampaign,
  useCreatives,
  useProviders,
} from "@/services/queries";
import { paceState } from "./campaign-table";

/** The path to air. Only the provider can complete the last two. */
const path: { label: string; by: string; reached: Campaign["status"][] }[] = [
  {
    label: "Submitted",
    by: "You",
    reached: [
      "in_review",
      "changes_requested",
      "approved",
      "submitted_to_provider",
      "scheduled",
      "live",
      "paused",
      "completed",
      "rejected",
    ],
  },
  {
    label: "Approved",
    by: "ContractorTV",
    reached: ["approved", "submitted_to_provider", "scheduled", "live", "paused", "completed"],
  },
  { label: "Scheduled", by: "Provider confirms", reached: ["scheduled", "live", "paused", "completed"] },
  { label: "Delivering", by: "Provider confirms", reached: ["live", "paused", "completed"] },
];
function Progress({ campaign }: { campaign: Campaign }) {
  const { providerConfirmation: pc } = campaign;
  return (
    <Panel className="p-5">
      <ol className="grid gap-4 sm:grid-cols-4">
        {path.map((p) => {
          const done = p.reached.includes(campaign.status);
          return (
            <li key={p.label} className={cn("border-t-[3px] pt-3", done ? "border-brand" : "border-line")}>
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                {done && <Check className="size-4 text-brand" aria-hidden="true" />}
                {p.label}
                <span className="sr-only">{done ? "(done)" : "(not yet)"}</span>
              </p>
              <p className="text-[0.8125rem] text-ink-3">{p.by}</p>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-ink-2">
        {campaignStatus[campaign.status].meaning}{" "}
        {pc &&
          `Last provider update: ${pc.status}, ${formatDateTime(pc.confirmedAt)} (reference ${pc.externalCampaignId}).`}
      </p>
    </Panel>
  );
}

function Detail({ c }: { c: Campaign }) {
  const router = useRouter();
  const providers = useProviders();
  const creatives = useCreatives();
  const assets = useAssets();
  const audiences = useAudiences(c.providerId);
  const creative = creatives.data?.find((x) => x.id === c.creativeId);
  const pause = useAction((api, id: string) => api.campaigns.pause({ id }), {
    success: "Campaign paused. The provider confirmed.",
  });
  const resume = useAction((api, id: string) => api.campaigns.resume({ id }), {
    success: "Campaign resumed. The provider confirmed.",
  });
  const copy = useAction((api, id: string) => api.campaigns.createDraft({ fromCampaignId: id }), {
    onSuccess: (d) => router.push(`/campaigns/new?draft=${d.id}`),
  });
  const needsWork = c.status === "changes_requested" || c.status === "rejected";
  return (
    <>
      <PageHeader
        back={
          <Link href="/campaigns" className="inline-flex items-center gap-1 text-ink-2 hover:text-ink">
            <ArrowLeft className="size-4" /> Campaigns
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            {c.name} <CampaignStatusBadge campaign={c} />
          </span>
        }
        description={`${objectiveLabel[c.objective]}${c.source === "stormwatch" ? ", started by StormWatch" : ""}`}
        actions={
          <>
            <Button
              variant={needsWork ? "primary" : "secondary"}
              loading={copy.isPending}
              onClick={() => copy.mutate(c.id)}
            >
              <Copy /> {needsWork ? "Edit and resubmit" : "Duplicate"}
            </Button>
            {c.status === "live" && (
              <Button variant="secondary" loading={pause.isPending} onClick={() => pause.mutate(c.id)}>
                <Pause /> Pause
              </Button>
            )}
            {c.status === "paused" && (
              <Button loading={resume.isPending} onClick={() => resume.mutate(c.id)}>
                <Play /> Resume
              </Button>
            )}
          </>
        }
      />
      <div className="space-y-6">
        {c.reviewNote && (
          <Notice
            tone="critical"
            title={
              c.status === "rejected" ? "This campaign was rejected" : "Our review team asked for a change"
            }
          >
            {c.reviewNote}
          </Notice>
        )}
        <Progress campaign={c} />
        <Panel>
          <dl className="grid sm:grid-cols-2 xl:grid-cols-5">
            <MetricHeadline label="Media spend" metric={c.metrics.mediaSpend} format="moneyRounded" />
            <MetricHeadline label="Impressions" metric={c.metrics.impressions} format="count" />
            <MetricHeadline label="Completion rate" metric={c.metrics.completionRate} format="percent" />
            <MetricHeadline label="Leads" metric={c.metrics.leads} format="count" />
            <MetricHeadline label="Cost per lead" metric={c.metrics.costPerLead} format="moneyRounded" />
          </dl>
          {c.pacing && (
            <div className="border-t border-line px-5 py-4">
              <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-semibold">This month: {paceState(c.pacing).label.toLowerCase()}</span>
                <span className="text-ink-2">
                  {formatMoneyRounded(c.pacing.spentCents)} of {formatMoneyRounded(c.pacing.budgetCents)}.
                  Expected by today: {formatMoneyRounded(c.pacing.expectedCents)}
                </span>
              </div>
              <Meter
                value={c.pacing.spentCents}
                max={c.pacing.budgetCents}
                marker={c.pacing.expectedCents}
                tone={paceState(c.pacing).tone}
                label="Budget used this month"
              />
            </div>
          )}
        </Panel>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
          <Panel>
            <PanelHeader
              title="Commercial"
              actions={
                creative && (
                  <Link
                    href={`/studio/${creative.id}`}
                    className="text-[0.8125rem] font-semibold text-brand hover:underline"
                  >
                    Open in studio
                  </Link>
                )
              }
            />
            <div className="px-5 pb-5">
              {creative ? (
                <SimplePlayer creative={creative} assets={assets.data} />
              ) : (
                <p className="text-sm text-ink-3">Loading commercial…</p>
              )}
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="Settings" />
            <Facts
              className="px-5 pb-3"
              items={[
                ["Provider", providers.data?.find((p) => p.id === c.providerId)?.name ?? "…"],
                [
                  "Budget",
                  `${formatMoney(c.mediaBudgetCents)} ${c.budgetType === "monthly" ? "a month" : "total"}, plus fees`,
                ],
                [
                  "Dates",
                  `${formatDate(c.startDate)} to ${c.endDate ? formatDate(c.endDate) : "no end date"}`,
                ],
                ["Times", c.dayparts.length ? c.dayparts.map((d) => daypartLabel[d]).join("; ") : "All day"],
                [
                  "Audiences",
                  c.audienceIds.length
                    ? c.audienceIds
                        .map((id) => audiences.data?.find((a) => a.id === id)?.name ?? "…")
                        .join(", ")
                    : "Everyone in the area",
                ],
                ["Services", c.services.join(", ")],
                ["Offer", c.offer || "None"],
                ["Call to action", c.callToAction],
                ["Landing page", c.landingPage],
                ["Tracking number", formatPhone(c.trackingPhone)],
              ]}
            />
          </Panel>
        </div>
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Where it runs"
            description={`${c.include.map(areaLabel).join(", ")}${c.exclude.length ? `. Excluding ${c.exclude.map(areaLabel).join(", ")}` : ""}`}
          />
          <AreaMap include={c.include} exclude={c.exclude} className="h-96" />
        </Panel>
      </div>
    </>
  );
}

export function CampaignDetailScreen({ id }: { id: string }) {
  return <Async query={useCampaign(id)}>{(c) => <Detail c={c} />}</Async>;
}
