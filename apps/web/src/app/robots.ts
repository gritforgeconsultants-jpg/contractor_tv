import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  // A demonstration must not show up in search results as a real service.
  if (process.env.NEXT_PUBLIC_API_MODE !== "http") return { rules: { userAgent: "*", disallow: "/" } };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/campaigns",
        "/studio",
        "/stormwatch",
        "/leads",
        "/billing",
        "/settings",
        "/onboarding",
        "/admin",
      ],
    },
    sitemap: `${site}/sitemap.xml`,
  };
}
