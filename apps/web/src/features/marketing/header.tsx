"use client";
import { Button, Logo, Sheet } from "@ctv/ui";
import { Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const links = [
  ["/#how", "How it works"],
  ["/#commercial", "Commercials"],
  ["/#targeting", "Targeting"],
  ["/#pricing", "Pricing"],
  ["/#faq", "Questions"],
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="on-navy sticky top-0 z-40 border-b border-white/10 bg-navy-950 text-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:px-6">
        <Link href="/" aria-label="ContractorTV home">
          <Logo tone="navy" />
        </Link>
        <nav aria-label="Main" className="hidden flex-1 lg:block">
          <ul className="flex gap-1 text-sm font-medium text-navy-200">
            {links.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="rounded-lg px-3 py-2 hover:text-white">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="onNavy" className="max-sm:hidden">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild className="max-sm:hidden">
            <Link href="/signup">Create account</Link>
          </Button>
          <Button
            variant="onNavy"
            size="icon"
            aria-label="Open menu"
            className="lg:hidden"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </Button>
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title="Menu">
        <nav aria-label="Mobile" className="flex flex-col gap-1">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-3 font-medium hover:bg-canvas"
            >
              {label}
            </Link>
          ))}
          <Button asChild className="mt-4">
            <Link href="/signup">Create account</Link>
          </Button>
          <Button asChild variant="secondary" className="mt-2">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild variant="ghost" className="mt-2">
            <Link href="/book-demo" onClick={() => setOpen(false)}>
              Book a demo
            </Link>
          </Button>
        </nav>
      </Sheet>
    </header>
  );
}
