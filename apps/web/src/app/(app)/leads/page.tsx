import { Suspense } from "react";
import { LeadsScreen } from "@/features/leads/leads";
export const metadata = { title: "Leads" };
export default function Page() {
  return (
    <Suspense>
      <LeadsScreen />
    </Suspense>
  );
}
