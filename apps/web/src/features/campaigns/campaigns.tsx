"use client";
import type { CampaignDraft, CampaignStatus } from "@ctv/contracts";
import { Button, EmptyState, Panel, PanelHeader, Segmented } from "@ctv/ui";
import { Plus, Trash2, Tv } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Async } from "@/components/async";
import { PageHeader } from "@/components/page";
import { formatRelative } from "@/lib/format";
import { useAction, useCampaigns, useDrafts } from "@/services/queries";
import { CampaignTable } from "./campaign-table";
import { STEPS } from "./wizard-steps";

type Filter = "all" | "running" | "waiting" | "ended";
const filters: Record<Filter, { label: string; statuses?: CampaignStatus[] }> = {
  all: { label: "All" },
  running: { label: "Running", statuses: ["live", "paused"] },
  waiting: {
    label: "Waiting",
    statuses: ["in_review", "changes_requested", "approved", "submitted_to_provider", "scheduled"],
  },
  ended: { label: "Ended", statuses: ["completed", "rejected"] },
};

function Drafts({ drafts }: { drafts: CampaignDraft[] }) {
  const discard = useAction((api, id: string) => api.campaigns.deleteDraft({ id }), {
    success: "Draft discarded.",
  });
  if (!drafts.length) return null;
  return (
    <Panel className="mb-6">
      <PanelHeader title="Pick up where you left off" />
      <ul>
        {drafts.map((d) => {
          const name = d.values.name || "Untitled campaign";
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="text-[0.8125rem] text-ink-3">
                  Step {d.step + 1} of {STEPS.length}: {STEPS[d.step]} · saved {formatRelative(d.updatedAt)}
                </p>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/campaigns/new?draft=${d.id}`}>Resume</Link>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Discard draft ${name}`}
                onClick={() => discard.mutate(d.id)}
              >
                <Trash2 />
              </Button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export function CampaignsScreen() {
  const [filter, setFilter] = useState<Filter>("all");
  const campaigns = useCampaigns();
  const drafts = useDrafts();
  const create = (
    <Button asChild>
      <Link href="/campaigns/new">
        <Plus /> New campaign
      </Link>
    </Button>
  );
  return (
    <>
      <PageHeader
        title="Campaigns"
        description="A campaign is live only after the advertising provider confirms it is running."
        actions={create}
      />
      <Drafts drafts={drafts.data ?? []} />
      <Panel>
        <div className="overflow-x-auto p-4">
          <Segmented
            label="Show"
            value={filter}
            onChange={setFilter}
            options={(Object.keys(filters) as Filter[]).map((value) => ({
              value,
              label: filters[value].label,
            }))}
          />
        </div>
        <Async query={campaigns}>
          {(all) => {
            const statuses = filters[filter].statuses;
            const list = statuses ? all.filter((c) => statuses.includes(c.status)) : all;
            if (!all.length)
              return (
                <EmptyState icon={<Tv />} title="Your first campaign starts here" action={create}>
                  Choose a goal, an area, a commercial and a budget. It takes about ten minutes, and nothing
                  runs until you submit it.
                </EmptyState>
              );
            return list.length ? (
              <CampaignTable campaigns={list} />
            ) : (
              <EmptyState title="No campaigns match this filter" />
            );
          }}
        </Async>
      </Panel>
    </>
  );
}
