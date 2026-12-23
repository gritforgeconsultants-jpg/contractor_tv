"use client";
import {
  Badge,
  Button,
  Dialog,
  Field,
  Input,
  Logo,
  Menu,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  Sheet,
  Textarea,
  cn,
} from "@ctv/ui";
import { ChevronsUpDown, LifeBuoy, LogOut, Menu as MenuIcon, RotateCcw } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { roleLabel } from "@/lib/labels";
import { resetDemoData } from "@/services";
import { useAction } from "@/services/queries";
import { useCurrentSession } from "./session-gate";

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  badge?: ReactNode;
}

function Nav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  // The longest match wins, so /admin does not light up on /admin/customers.
  const active = items
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
      <ul className="space-y-0.5">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              onClick={onNavigate}
              aria-current={active === i.href ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-navy-200 transition-colors hover:bg-white/8 hover:text-white [&_svg]:size-[1.125rem] [&_svg]:text-navy-300",
                active === i.href && "bg-white/12 font-semibold text-white [&_svg]:text-[#8fb0ff]",
              )}
            >
              {i.icon}
              <span className="flex-1">{i.label}</span>
              {i.badge}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SupportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const send = useAction((api, input: { subject: string; message: string }) => api.support.create(input), {
    success: "Message sent. We will reply by email.",
    onSuccess: () => {
      setSubject("");
      setMessage("");
      onOpenChange(false);
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Contact support"
      description="Tell us what you were trying to do."
      footer={
        <Button loading={send.isPending} onClick={() => send.mutate({ subject, message })}>
          Send message
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Subject">
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="Message">
          <Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

export function DemoBanner() {
  return (
    <p className="bg-caution-soft px-4 py-1.5 text-center text-[0.8125rem] text-caution">
      <strong className="font-semibold">Demonstration mode.</strong> All data is invented. Nothing airs and no
      one is charged.
    </p>
  );
}

export function Shell({
  items,
  homeHref,
  label,
  children,
}: {
  items: NavItem[];
  homeHref: string;
  label?: string;
  children: ReactNode;
}) {
  const session = useCurrentSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [support, setSupport] = useState(false);
  const membership =
    session.memberships.find((m) => m.accountId === session.activeAccountId) ?? session.memberships[0]!;
  const logout = useAction((api) => api.auth.logout(), { onSuccess: () => router.replace("/login") });
  const reset = useAction(async () => resetDemoData(), {
    success: "Demo data restored.",
  });

  const account = (
    <div className="border-t border-white/10 p-3">
      <Menu
        align="start"
        trigger={
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/8"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">
                {membership.accountName}
              </span>
              <span className="block truncate text-xs text-navy-300">{session.user.fullName}</span>
            </span>
            <ChevronsUpDown className="size-4 text-navy-300" aria-hidden="true" />
            <span className="sr-only">Account menu</span>
          </button>
        }
      >
        <MenuLabel>
          {session.user.email}
          <span className="block">{roleLabel[membership.role]}</span>
        </MenuLabel>
        <MenuSeparator />
        {membership.role !== "platform_admin" && (
          <MenuItem onSelect={() => setSupport(true)}>
            <LifeBuoy /> Contact support
          </MenuItem>
        )}
        {session.isDemo && (
          <MenuItem onSelect={() => reset.mutate(undefined)}>
            <RotateCcw /> Restore demo data
          </MenuItem>
        )}
        <MenuItem onSelect={() => logout.mutate(undefined)}>
          <LogOut /> Log out
        </MenuItem>
      </Menu>
    </div>
  );

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="on-navy sticky top-0 hidden h-dvh flex-col bg-navy-950 lg:flex">
        <div className="flex flex-wrap items-center gap-2 px-5 py-5">
          <Link href={homeHref} aria-label="ContractorTV home">
            <Logo tone="navy" />
          </Link>
          {label && <Badge className="bg-white/12 text-white">{label}</Badge>}
        </div>
        <Nav items={items} />
        {account}
      </aside>
      <div className="min-w-0">
        <div className="on-navy sticky top-0 z-40 flex items-center justify-between bg-navy-950 px-4 py-2.5 lg:hidden">
          <Link href={homeHref} aria-label="ContractorTV home">
            <Logo tone="navy" />
          </Link>
          <Button variant="onNavy" size="icon" aria-label="Open menu" onClick={() => setOpen(true)}>
            <MenuIcon />
          </Button>
        </div>
        <Sheet
          open={open}
          onOpenChange={setOpen}
          side="left"
          title="Menu"
          className="on-navy bg-navy-950 text-white [&>div:nth-child(2)]:p-0"
        >
          <div className="flex h-full flex-col">
            <Nav items={items} onNavigate={() => setOpen(false)} />
            {account}
          </div>
        </Sheet>
        {session.isDemo && <DemoBanner />}
        <main id="main" className="mx-auto max-w-[88rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
      <SupportDialog open={support} onOpenChange={setSupport} />
    </div>
  );
}
