import { CampaignDetailScreen } from "@/features/campaigns/campaign-detail";
export const metadata = { title: "Campaign" };
export default async function Page({ params }: PageProps<"/campaigns/[id]">) {
  return <CampaignDetailScreen id={(await params).id} />;
}
