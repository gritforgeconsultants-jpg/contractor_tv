import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import { SessionGate } from "@/components/session-gate";

export const metadata = { robots: { index: false } };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <SessionGate area="app">
        <AppShell>{children}</AppShell>
      </SessionGate>
    </Providers>
  );
}
