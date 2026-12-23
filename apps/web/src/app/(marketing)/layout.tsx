import { Logo } from "@ctv/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { DemoProvider } from "@/features/marketing/commercial-demo";
import { SiteHeader } from "@/features/marketing/header";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <DemoProvider>
      <SiteHeader />
      <main id="main">{children}</main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-4 px-4 py-10 text-sm text-ink-2 sm:px-6">
          <Logo className="mr-auto" />
          {[
            ["/book-demo", "Book a demo"],
            ["/login", "Log in"],
            ["/privacy", "Privacy"],
            ["/terms", "Terms"],
          ].map(([href, label]) => (
            <Link key={href} href={href!} className="hover:text-ink hover:underline">
              {label}
            </Link>
          ))}
          <p className="w-full text-[0.8125rem] text-ink-3">
            ContractorTV is a working demonstration. Company names, results and advertising providers shown on
            this site are invented.
          </p>
        </div>
      </footer>
    </DemoProvider>
  );
}
