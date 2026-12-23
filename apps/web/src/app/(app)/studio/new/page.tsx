import { Suspense } from "react";
import { CreateScreen } from "@/features/studio/create";
export const metadata = { title: "New commercial" };
export default function Page() {
  return (
    <Suspense>
      <CreateScreen />
    </Suspense>
  );
}
