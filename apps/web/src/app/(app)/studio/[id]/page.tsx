import { Suspense } from "react";
import { StudioScreen } from "@/features/studio/editor";
export const metadata = { title: "Commercial studio" };
export default async function Page({ params }: PageProps<"/studio/[id]">) {
  const { id } = await params;
  return (
    <Suspense>
      <StudioScreen id={id} />
    </Suspense>
  );
}
