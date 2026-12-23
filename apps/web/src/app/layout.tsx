import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "ContractorTV: streaming TV advertising for contractors", template: "%s | ContractorTV" },
  description:
    "Create your commercial, target your service area, and reach potential customers on the biggest screen in their home.",
  openGraph: { siteName: "ContractorTV", type: "website" },
};
export const viewport: Viewport = { themeColor: "#0a1730" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a
          href="#main"
          className="sr-only z-[100] rounded-lg bg-white px-4 py-2 font-semibold text-ink shadow-raised focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
