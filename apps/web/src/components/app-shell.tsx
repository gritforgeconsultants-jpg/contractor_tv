"use client";
import { Clapperboard, CloudLightning, CreditCard, Inbox, LayoutDashboard, Settings, Tv } from "lucide-react";
import type { ReactNode } from "react";
import { useLeads, useStorm } from "@/services/queries";
import { Shell } from "./shell";

function Count({ n, label }: { n: number; label: string }) {
  if (!n) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-semibold text-white">
      {n}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const leads = useLeads().data?.filter((l) => l.status === "new").length ?? 0;
  const matches = useStorm().data?.matches.filter((m) => m.status === "awaiting_approval").length ?? 0;
  return (
    <Shell
      homeHref="/dashboard"
      items={[
        { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard /> },
        { href: "/campaigns", label: "Campaigns", icon: <Tv /> },
        { href: "/studio", label: "Commercials", icon: <Clapperboard /> },
        {
          href: "/stormwatch",
          label: "StormWatch",
          icon: <CloudLightning />,
          badge: <Count n={matches} label="waiting for approval" />,
        },
        { href: "/leads", label: "Leads", icon: <Inbox />, badge: <Count n={leads} label="new" /> },
        { href: "/billing", label: "Billing", icon: <CreditCard /> },
        { href: "/settings", label: "Settings", icon: <Settings /> },
      ]}
    >
      {children}
    </Shell>
  );
}
