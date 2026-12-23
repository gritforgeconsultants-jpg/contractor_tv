import { isConfirmedLive, type Campaign, type CreativeStatus } from "@ctv/contracts";
import { Badge } from "@ctv/ui";
import { campaignStatus, creativeStatus } from "@/lib/labels";

/** The only component that may say "Live". Without a delivering confirmation it says so. */
export function CampaignStatusBadge({
  campaign,
}: {
  campaign: Pick<Campaign, "status" | "providerConfirmation">;
}) {
  if (campaign.status === "live" && !isConfirmedLive(campaign))
    return <Badge tone="caution">Waiting for provider</Badge>;
  const s = campaignStatus[campaign.status];
  return (
    <Badge tone={s.tone}>
      {campaign.status === "live" && (
        <span className="size-1.5 rounded-full bg-positive-mark" aria-hidden="true" />
      )}
      {s.label}
    </Badge>
  );
}
export function CreativeStatusBadge({ status }: { status: CreativeStatus }) {
  return <Badge tone={creativeStatus[status].tone}>{creativeStatus[status].label}</Badge>;
}
