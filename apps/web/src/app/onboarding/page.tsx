import { Providers } from "@/components/providers";
import { SessionGate } from "@/components/session-gate";
import { OnboardingScreen } from "@/features/onboarding/onboarding";
export const metadata = { title: "Set up your business", robots: { index: false } };
export default function Page() {
  return (
    <Providers>
      <SessionGate area="onboarding">
        <OnboardingScreen />
      </SessionGate>
    </Providers>
  );
}
