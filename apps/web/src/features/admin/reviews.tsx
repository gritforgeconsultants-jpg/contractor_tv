"use client";
import { ReviewDecision, type AdminOverview, type ApiClient, type Creative } from "@ctv/contracts";
import { Badge, Button, CheckField, Dialog, EmptyState, Field, Notice, Panel, Textarea } from "@ctv/ui";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { AreaMap } from "@/components/area-map";
import { Facts, PageHeader } from "@/components/page";
import { SimplePlayer } from "@/features/studio/player";
import { formatDate, formatMoney, formatRelative } from "@/lib/format";
import { areaLabel } from "@/lib/geo";
import { objectiveLabel } from "@/lib/labels";
import { useAction, useAssets, useCreatives } from "@/services/queries";

type Decide = ApiClient["admin"]["decideCampaign"];
function Decision({
  id,
  checks,
  call,
  approveLabel,
}: {
  id: string;
  checks: string[];
  call: (api: ApiClient) => Decide;
  approveLabel: string;
}) {
  const [done, setDone] = useState<string[]>([]);
  const [asking, setAsking] = useState<"request_changes" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const decide = useAction((api, v: Parameters<Decide>[0]) => call(api)(v), {
    success: "Decision saved.",
    onSuccess: () => setAsking(null),
  });
  function send() {
    const v = { id, decision: asking!, note };
    const parsed = ReviewDecision.safeParse(v);
    setError(parsed.success ? undefined : parsed.error.issues[0]?.message);
    if (parsed.success) decide.mutate(v);
  }
  return (
    <div className="border-t border-line bg-canvas/60 p-5">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold">Check before you approve</legend>
        {checks.map((c) => (
          <CheckField
            key={c}
            label={c}
            checked={done.includes(c)}
            onCheckedChange={(v) => setDone(v ? [...done, c] : done.filter((x) => x !== c))}
          />
        ))}
      </fieldset>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          disabled={done.length < checks.length}
          loading={decide.isPending && !asking}
          onClick={() => decide.mutate({ id, decision: "approve" })}
        >
          {approveLabel}
        </Button>
        <Button variant="secondary" onClick={() => setAsking("request_changes")}>
          Request changes
        </Button>
        <Button variant="dangerOutline" onClick={() => setAsking("reject")}>
          Reject
        </Button>
      </div>
      <Dialog
        open={Boolean(asking)}
        onOpenChange={() => setAsking(null)}
        title={asking === "reject" ? "Reject this submission?" : "What needs to change?"}
        description="The customer will see this note."
        footer={
          <Button
            variant={asking === "reject" ? "danger" : "primary"}
            loading={decide.isPending}
            onClick={send}
          >
            {asking === "reject" ? "Reject" : "Send to customer"}
          </Button>
        }
      >
        <Field label="Note to customer" error={error} required>
          <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Dialog>
    </div>
  );
}

export function CampaignApprovals({ d }: { d: AdminOverview }) {
  const own = useCreatives().data ?? [];
  const assets = useAssets().data;
  const all: Creative[] = [...own, ...d.creativeReviews.map((r) => r.creative)];
  return (
    <>
      <PageHeader
        title="Campaign review"
        description="Approving sends a campaign to the provider. It does not make it live."
      />
      {d.campaignReviews.length === 0 && (
        <Panel>
          <EmptyState icon={<CircleCheck />} title="The queue is clear" />
        </Panel>
      )}
      <div className="space-y-6">
        {d.campaignReviews.map(({ id, customerName, submittedAt, campaign: c }) => {
          const creative = all.find((x) => x.id === c.creativeId);
          return (
            <Panel key={id} aria-label={c.name}>
              <div className="flex flex-wrap items-start justify-between gap-2 p-5">
                <div>
                  <h2 className="text-base font-semibold">{c.name}</h2>
                  <p className="text-sm text-ink-2">
                    {customerName} · submitted {formatRelative(submittedAt)}
                  </p>
                </div>
                <Badge tone="brand">{objectiveLabel[c.objective]}</Badge>
              </div>
              <div className="grid gap-5 px-5 pb-5 lg:grid-cols-3">
                <div>
                  {creative ? (
                    <SimplePlayer creative={creative} assets={assets} />
                  ) : (
                    <Notice tone="caution">Commercial preview is not available.</Notice>
                  )}
                </div>
                <Facts
                  items={[
                    [
                      "Budget",
                      `${formatMoney(c.mediaBudgetCents)} ${c.budgetType === "monthly" ? "a month" : "total"}`,
                    ],
                    ["Starts", formatDate(c.startDate)],
                    ["Areas", c.include.map(areaLabel).join(", ")],
                    ["Services", c.services.join(", ")],
                    ["Offer", c.offer || "None"],
                    ["Landing page", c.landingPage],
                  ]}
                />
                <AreaMap
                  include={c.include}
                  exclude={c.exclude}
                  className="h-56 rounded-lg border border-line"
                />
              </div>
              <Decision
                id={id}
                approveLabel="Approve and send to provider"
                call={(api) => api.admin.decideCampaign}
                checks={[
                  "Offer and services match the landing page",
                  "Phone number and QR code work",
                  "Contractor license is shown where the state requires it",
                  "Budget and dates meet provider minimums",
                ]}
              />
            </Panel>
          );
        })}
      </div>
    </>
  );
}

export function CreativeApprovals({ d }: { d: AdminOverview }) {
  const assets = useAssets().data;
  return (
    <>
      <PageHeader
        title="Commercial review"
        description="Check claims, rights and quality before a provider sees it."
      />
      {d.creativeReviews.length === 0 && (
        <Panel>
          <EmptyState icon={<CircleCheck />} title="Nothing to review" />
        </Panel>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        {d.creativeReviews.map(({ id, customerName, submittedAt, creative: c }) => (
          <Panel key={id} aria-label={c.name}>
            <div className="p-5">
              <h2 className="text-base font-semibold">{c.name}</h2>
              <p className="mb-4 text-sm text-ink-2">
                {customerName} · {c.durationSec} seconds · {formatRelative(submittedAt)}
              </p>
              <SimplePlayer creative={c} assets={assets} />
              <details className="mt-4 text-sm">
                <summary className="font-semibold">Read the full script</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-2">
                  {c.scenes.map((s) => (
                    <li key={s.id}>{s.voiceover || "(no voiceover)"}</li>
                  ))}
                </ol>
              </details>
            </div>
            <Decision
              id={id}
              approveLabel="Approve commercial"
              call={(api) => api.admin.decideCreative}
              checks={[
                "No unproven claims or guarantees",
                "No statement that homes are damaged",
                "Offer terms are clear",
                "Text is readable and spelled correctly",
              ]}
            />
          </Panel>
        ))}
      </div>
    </>
  );
}
