"use client";
import {
  ClipboardCheck,
  CloudLightning,
  Clapperboard,
  Flag,
  LayoutDashboard,
  LifeBuoy,
  RadioTower,
  Scale,
  ScrollText,
  TrendingUp,
  Users,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { useAdmin } from "@/services/queries";

export function AdminShell({ children }: { children: ReactNode }) {
  const d = useAdmin().data;
  const count = (n?: number) =>
    n ? (
      <span className="rounded-full bg-white/15 px-2 text-xs font-semibold text-white">{n}</span>
    ) : undefined;
  return (
    <Shell
      homeHref="/admin"
      label="Admin"
      items={[
        { href: "/admin", label: "Overview", icon: <LayoutDashboard /> },
        {
          href: "/admin/campaigns",
          label: "Campaign review",
          icon: <ClipboardCheck />,
          badge: count(d?.campaignReviews.length),
        },
        {
          href: "/admin/creatives",
          label: "Commercial review",
          icon: <Clapperboard />,
          badge: count(d?.creativeReviews.length),
        },
        { href: "/admin/customers", label: "Customers", icon: <Users /> },
        {
          href: "/admin/support",
          label: "Support",
          icon: <LifeBuoy />,
          badge: count(d?.tickets.filter((t) => t.status === "open").length),
        },
        { href: "/admin/providers", label: "Ad providers", icon: <RadioTower /> },
        { href: "/admin/reconciliation", label: "Reconciliation", icon: <Scale /> },
        { href: "/admin/revenue", label: "Revenue", icon: <TrendingUp /> },
        {
          href: "/admin/jobs",
          label: "Failed jobs",
          icon: <Wrench />,
          badge: count(d?.jobs.filter((j) => j.status === "failed").length),
        },
        { href: "/admin/weather", label: "Weather automation", icon: <CloudLightning /> },
        { href: "/admin/audit", label: "Audit log", icon: <ScrollText /> },
        { href: "/admin/flags", label: "Feature flags", icon: <Flag /> },
      ]}
    >
      {children}
    </Shell>
  );
}
