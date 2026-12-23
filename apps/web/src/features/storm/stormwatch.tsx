"use client";
import type { StormTrigger, StormWatchState, TriggerMatch, WeatherEvent } from "@ctv/contracts";
import { Badge, Button, Dialog, EmptyState, Meter, Notice, Panel, PanelHeader, Segmented, cn } from "@ctv/ui";
import { CirclePause, CirclePlay, CloudLightning, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Async } from "@/components/async";
import { MapView } from "@/components/map";
import type { MapRegion } from "@/components/map/types";
import { PageHeader } from "@/components/page";
import { SimplePlayer } from "@/features/studio/player";
import { formatDateTime, formatMoney, formatRelative } from "@/lib/format";
import { areaLabel, geoShapes, zipsIn } from "@/lib/geo";
import { evidenceLabel, hazardLabel } from "@/lib/labels";
import { useAction, useAssets, useBilling, useCreatives, useStorm } from "@/services/queries";
import { TriggerSheet } from "./trigger-sheet";

const evidenceColor: Record<WeatherEvent["evidence"], string> = {
  forecast: "#c9d3e2",
  watch: "#86a9ff",
  warning: "#f3b04c",
  observed_report: "#e07b39",
  confirmed_damage: "#b42318",
};
const rank = Object.keys(evidenceColor) as WeatherEvent["evidence"][];

export const EvidenceBadge = ({ evidence }: { evidence: WeatherEvent["evidence"] }) => (
  <Badge tone={evidenceLabel[evidence].tone}>{evidenceLabel[evidence].label}</Badge>
);

function WeatherMap({ events }: { events: WeatherEvent[] }) {
  const regions = useMemo<MapRegion[]>(() => {
    const top = new Map<string, WeatherEvent>();
    for (const e of [...events].sort((a, b) => rank.indexOf(a.evidence) - rank.indexOf(b.evidence)))
      for (const z of zipsIn(e.areas)) top.set(z, e);
    return geoShapes.zips.features.map((z) => {
      const e = top.get(z.properties.id);
      return {
        id: z.properties.id,
        name: `${z.properties.name} ${z.properties.city}`,
        geometry: z.geometry,
        fill: e ? evidenceColor[e.evidence] : null,
        detail: e ? `${evidenceLabel[e.evidence].label}: ${e.title}` : "No active weather",
      };
    });
  }, [events]);
  return (
    <MapView
      className="h-80 lg:h-[26rem]"
      regions={regions}
      label={`Weather map. ${events.map((e) => `${evidenceLabel[e.evidence].label}: ${e.title}, ${e.areas.map((a) => a.name).join(" and ")}`).join(". ") || "No active weather."}`}
    />
  );
}

function Feed({ state }: { state: StormWatchState }) {
  const [tab, setTab] = useState<"active" | "past">("active");
  const events = state.events.filter((e) => (tab === "active" ? e.isActive : !e.isActive));
  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        title="Weather in your market"
        description={`Updated ${formatRelative(state.feedUpdatedAt)}. Demo weather, not a real forecast. Never use it for safety decisions.`}
        actions={
          <Segmented
            label="Weather period"
            value={tab}
            onChange={setTab}
            options={[
              { value: "active", label: "Active" },
              { value: "past", label: "Past events" },
            ]}
          />
        }
      />
      <div className="grid border-t border-line lg:grid-cols-[minmax(0,1fr)_24rem]">
        <WeatherMap events={events} />
        <div
          role="region"
          aria-label="Weather events"
          tabIndex={0}
          className="border-t border-line lg:max-h-[26rem] lg:overflow-y-auto lg:border-t-0 lg:border-l"
        >
          {tab === "past" && !state.historyAvailable ? (
            <EmptyState title="History is not available">
              Your weather source does not provide past events.
            </EmptyState>
          ) : events.length === 0 ? (
            <EmptyState icon={<CloudLightning />} title="Quiet skies">
              No {tab === "active" ? "active" : "past"} weather in this market.
            </EmptyState>
          ) : (
            <ul>
              {events.map((e) => (
                <li key={e.id} className="border-t border-line px-5 py-3.5 first:border-t-0">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-sans text-sm font-semibold">{e.title}</h3>
                    <EvidenceBadge evidence={e.evidence} />
                  </div>
                  <p className="mt-1 text-[0.8125rem] text-ink-2">{e.description}</p>
                  <p className="mt-1 text-[0.8125rem] text-ink-3">
                    {e.areas.map((a) => a.name).join(", ")} · {formatDateTime(e.startsAt)} to{" "}
                    {formatDateTime(e.endsAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-2 border-t border-line bg-canvas/60 px-5 py-3 text-[0.8125rem] sm:grid-cols-2 xl:grid-cols-5">
        {rank.map((k) => (
          <div key={k}>
            <dt className="flex items-center gap-2 font-semibold">
              <span
                className="size-2.5 rounded-sm"
                style={{ background: evidenceColor[k] }}
                aria-hidden="true"
              />
              {evidenceLabel[k].label}
            </dt>
            <dd className="text-ink-3">{evidenceLabel[k].meaning}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function PendingMatch({
  match,
  trigger,
  paused,
}: {
  match: TriggerMatch;
  trigger?: StormTrigger;
  paused: boolean;
}) {
  const [open, setOpen] = useState(false);
  const creative = useCreatives().data?.find((c) => c.id === trigger?.creativeId);
  const assets = useAssets();
  const decide = useAction((api, approve: boolean) => api.storm.decideMatch({ id: match.id, approve }), {
    success: (m) =>
      m.status === "approved"
        ? "Approved and sent to the provider. It is not live until they confirm."
        : "Declined. Nothing will run.",
    onSuccess: () => setOpen(false),
  });
  return (
    <Panel className="border-caution-mark/50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-80">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone="caution">Waiting for your approval</Badge>
            <span className="text-ink-3">{formatRelative(match.createdAt)}</span>
          </p>
          <h2 className="mt-2 text-base font-semibold">{match.event.title}</h2>
          <p className="mt-1 text-sm text-ink-2">
            Matched your trigger “{match.triggerName}”. If you approve, up to{" "}
            {formatMoney(match.proposedBudgetCents)} will be spent over {trigger?.durationDays ?? "a few"}{" "}
            days in {match.event.areas.map(areaLabel).join(", ")}.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            loading={decide.isPending && decide.variables === false}
            onClick={() => decide.mutate(false)}
          >
            Decline
          </Button>
          <Button disabled={paused} onClick={() => setOpen(true)}>
            Review and approve
          </Button>
        </div>
      </div>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Approve this storm campaign?"
        className="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Not yet
            </Button>
            <Button loading={decide.isPending} onClick={() => decide.mutate(true)}>
              Approve up to {formatMoney(match.proposedBudgetCents)}
            </Button>
          </>
        }
      >
        <Notice tone="caution" title={evidenceLabel[match.event.evidence].label} className="mb-4">
          {match.event.description} Your commercial should offer an inspection, not claim that homes are
          damaged.
        </Notice>
        {creative && <SimplePlayer creative={creative} assets={assets.data} />}
      </Dialog>
    </Panel>
  );
}

function TriggerRow({ trigger, onEdit }: { trigger: StormTrigger; onEdit: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const creative = useCreatives().data?.find((c) => c.id === trigger.creativeId);
  const remove = useAction((api, id: string) => api.storm.deleteTrigger({ id }), {
    success: "Trigger deleted.",
  });
  return (
    <li className="border-t border-line px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 font-sans text-sm font-semibold">
            {trigger.name}
            <Badge tone={trigger.enabled ? "positive" : "neutral"}>
              {trigger.enabled ? "Watching" : "Off"}
            </Badge>
            <Badge tone={trigger.activation === "automatic" ? "caution" : "neutral"}>
              {trigger.activation === "automatic" ? "Runs automatically" : "Asks you first"}
            </Badge>
          </h3>
          <p className="mt-1 text-[0.8125rem] text-ink-2">
            {trigger.hazards.map((h) => hazardLabel[h]).join(", ")} in{" "}
            {trigger.areas.map(areaLabel).join(", ")}
          </p>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${trigger.name}`}>
            <Pencil /> Edit
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Delete ${trigger.name}`}
            onClick={() => setConfirming(true)}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-[0.8125rem] sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ["Starts at", evidenceLabel[trigger.minimumEvidence].label],
            ["Budget", `${formatMoney(trigger.dailyBudgetCents)} a day for ${trigger.durationDays} days`],
            [
              "Caps",
              `${formatMoney(trigger.eventBudgetCapCents)} per event, ${formatMoney(trigger.monthlyBudgetCapCents)} a month`,
            ],
            ["Commercial", creative?.name ?? "…"],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt className="text-ink-3">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete “${trigger.name}”?`}
        description="It will stop watching right away. Campaigns it already started keep running."
        footer={
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(trigger.id)}>
            Delete trigger
          </Button>
        }
      />
    </li>
  );
}

function StormWatch({ state }: { state: StormWatchState }) {
  const [editing, setEditing] = useState<StormTrigger | "new" | null>(null);
  const pause = useAction((api, paused: boolean) => api.storm.setPaused({ paused }), {
    success: (s) =>
      s.paused ? "StormWatch is paused. Nothing new will start." : "StormWatch is watching again.",
  });
  const waiting = state.matches.filter((m) => m.status === "awaiting_approval");
  const decided = state.matches.filter((m) => m.status !== "awaiting_approval");
  const cap = state.triggers.filter((t) => t.enabled).reduce((s, t) => s + t.monthlyBudgetCapCents, 0);
  return (
    <>
      <PageHeader
        title="StormWatch"
        description="Get your commercial ready before bad weather, then run it when homeowners need you."
        actions={
          <>
            <Button
              variant={state.paused ? "primary" : "dangerOutline"}
              loading={pause.isPending}
              onClick={() => pause.mutate(!state.paused)}
            >
              {state.paused ? <CirclePlay /> : <CirclePause />}{" "}
              {state.paused ? "Resume StormWatch" : "Pause everything"}
            </Button>
            <Button variant={state.paused ? "secondary" : "primary"} onClick={() => setEditing("new")}>
              <Plus /> New trigger
            </Button>
          </>
        }
      />
      <div className="space-y-6">
        {state.paused && (
          <Notice tone="critical" role="status" title="StormWatch is paused">
            No storm campaign can start, whatever your triggers say. Paused{" "}
            {state.pausedAt && formatDateTime(state.pausedAt)}.
          </Notice>
        )}
        {waiting.map((m) => (
          <PendingMatch
            key={m.id}
            match={m}
            paused={state.paused}
            trigger={state.triggers.find((t) => t.id === m.triggerId)}
          />
        ))}
        <Feed state={state} />
        <Panel>
          <PanelHeader
            title="Your triggers"
            description="A trigger only runs a commercial that you and our team have already approved."
          />
          {state.triggers.length ? (
            <ul className={cn(state.paused && "opacity-60")}>
              {state.triggers.map((t) => (
                <TriggerRow key={t.id} trigger={t} onEdit={() => setEditing(t)} />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<CloudLightning />}
              title="No triggers yet"
              action={
                <Button onClick={() => setEditing("new")}>
                  <Plus /> New trigger
                </Button>
              }
            >
              Choose the weather, the area and a spending cap. We ask before anything runs.
            </EmptyState>
          )}
          {cap > 0 && (
            <div className="border-t border-line px-5 py-4">
              <p className="mb-2 flex justify-between text-sm">
                <span className="font-semibold">Storm spending this month</span>
                <span>
                  {formatMoney(state.spentThisMonthCents)} of {formatMoney(cap)}
                </span>
              </p>
              <Meter value={state.spentThisMonthCents} max={cap} label="Storm spending this month" />
            </div>
          )}
        </Panel>
        {decided.length > 0 && (
          <Panel>
            <PanelHeader title="Past decisions" />
            <ul>
              {decided.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm"
                >
                  <span>
                    <span className="font-semibold">{m.event.title}</span>{" "}
                    <span className="text-ink-3">{m.triggerName}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge tone={m.status === "approved" ? "brand" : "neutral"}>
                      {
                        {
                          approved: "Approved",
                          declined: "Declined",
                          expired: "Expired",
                          blocked_by_pause: "Blocked by pause",
                          awaiting_approval: "",
                        }[m.status]
                      }
                    </Badge>
                    {m.campaignId && (
                      <Link
                        href={`/campaigns/${m.campaignId}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        View campaign
                      </Link>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
      {editing && (
        <TriggerSheet trigger={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function Upgrade() {
  return (
    <>
      <PageHeader title="StormWatch" />
      <Panel>
        <EmptyState
          icon={<CloudLightning />}
          title="StormWatch is part of the Growth plan"
          action={
            <Button asChild>
              <Link href="/billing">See plans</Link>
            </Button>
          }
        >
          Set up a commercial and a budget in advance, and run them when severe weather hits your area. You
          approve every activation unless you choose otherwise.
        </EmptyState>
      </Panel>
    </>
  );
}

export function StormWatchScreen() {
  const billing = useBilling();
  const storm = useStorm();
  return (
    <Async query={billing}>
      {(b) =>
        b.plans.find((p) => p.id === b.subscription.planId)?.stormWatch ? (
          <Async query={storm}>{(s) => <StormWatch state={s} />}</Async>
        ) : (
          <Upgrade />
        )
      }
    </Async>
  );
}
