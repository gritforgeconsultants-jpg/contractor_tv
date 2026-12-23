import { Suspense } from "react";
import { WizardScreen } from "@/features/campaigns/wizard";
export const metadata = { title: "New campaign" };
export default function Page() {
  return (
    <Suspense>
      <WizardScreen />
    </Suspense>
  );
}
