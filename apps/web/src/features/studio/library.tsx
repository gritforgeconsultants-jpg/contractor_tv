"use client";
import type { Creative } from "@ctv/contracts";
import { Button, EmptyState, Menu, MenuItem, Panel } from "@ctv/ui";
import { Clapperboard, Copy, Ellipsis, Plus, Tv } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Async } from "@/components/async";
import { PageHeader } from "@/components/page";
import { CreativeStatusBadge } from "@/components/status";
import { formatRelative } from "@/lib/format";
import { useAction, useAssets, useCreatives } from "@/services/queries";
import { CommercialFrame } from "./player";

const originLabel = { ai: "Made with AI", template: "From a template", upload: "Uploaded" };
function Card({ c }: { c: Creative }) {
  const assets = useAssets();
  const router = useRouter();
  const duplicate = useAction((api, id: string) => api.creatives.duplicate({ id }), {
    success: "Copied to a new draft.",
    onSuccess: (d) => router.push(`/studio/${d.id}`),
  });
  return (
    <Panel className="flex flex-col p-3">
      <Link href={`/studio/${c.id}`} tabIndex={-1} aria-hidden="true">
        <CommercialFrame creative={c} assets={assets.data} />
      </Link>
      <div className="mt-3 flex items-start justify-between gap-2 px-1">
        <div className="min-w-0">
          <h2 className="truncate font-sans text-sm font-semibold">
            <Link href={`/studio/${c.id}`} className="hover:underline">
              {c.name}
            </Link>
          </h2>
          <p className="mt-0.5 text-[0.8125rem] text-ink-3">
            {c.durationSec} seconds · {originLabel[c.origin]} · {formatRelative(c.updatedAt)}
          </p>
        </div>
        <Menu
          trigger={
            <Button variant="ghost" size="iconSm" aria-label={`More actions for ${c.name}`}>
              <Ellipsis />
            </Button>
          }
        >
          <MenuItem onSelect={() => duplicate.mutate(c.id)}>
            <Copy /> Make a copy
          </MenuItem>
          {c.status === "approved" && (
            <MenuItem onSelect={() => router.push(`/campaigns/new?creative=${c.id}`)}>
              <Tv /> Use in a campaign
            </MenuItem>
          )}
        </Menu>
      </div>
      <div className="mt-2 px-1">
        <CreativeStatusBadge status={c.status} />
      </div>
    </Panel>
  );
}

export function LibraryScreen() {
  const creatives = useCreatives();
  const create = (
    <Button asChild>
      <Link href="/studio/new">
        <Plus /> New commercial
      </Link>
    </Button>
  );
  return (
    <>
      <PageHeader
        title="Commercials"
        description="Make, edit and approve what goes on TV."
        actions={create}
      />
      <Async query={creatives}>
        {(list) =>
          list.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((c) => (
                <Card key={c.id} c={c} />
              ))}
            </div>
          ) : (
            <Panel>
              <EmptyState icon={<Clapperboard />} title="Make your first commercial" action={create}>
                Start from a script written for your trade, then add your own job photos.
              </EmptyState>
            </Panel>
          )
        }
      </Async>
    </>
  );
}
