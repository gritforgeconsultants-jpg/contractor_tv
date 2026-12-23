import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { SessionGate } from "@/components/session-gate";
import { AdminShell } from "@/features/admin/shell";
export const metadata = { robots: { index: false } };
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <SessionGate area="admin">
        <AdminShell>{children}</AdminShell>
      </SessionGate>
    </Providers>
  );
}
