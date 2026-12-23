import { Logo } from "@ctv/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <main id="main" className="flex flex-col bg-surface px-6 py-8 sm:px-12">
          <Link href="/" aria-label="ContractorTV home" className="self-start">
            <Logo />
          </Link>
          <div className="mx-auto my-auto w-full max-w-sm py-10">{children}</div>
        </main>
        <aside className="on-navy hidden bg-navy-950 p-12 text-white lg:flex lg:flex-col lg:justify-center">
          <div className="mx-auto max-w-md">
            <p className="font-display text-3xl leading-tight font-semibold">What you will need</p>
            <ol className="mt-8 space-y-6 text-navy-200">
              {[
                ["Your service area", "Cities, counties or ZIP codes where you want jobs."],
                ["A few job photos", "Phone photos are fine. You can also start from a template."],
                ["A monthly budget", "You see every fee before you submit anything."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="font-display text-xl font-semibold text-white tabular-nums">{i + 1}</span>
                  <span>
                    <span className="block font-semibold text-white">{t}</span>
                    {d}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </Providers>
  );
}
