import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export async function enter(page: Page, as: "Contractor" | "Administrator") {
  await page.goto("/login");
  await page.getByRole("button", { name: as }).click();
  await page.waitForURL(as === "Administrator" ? "**/admin" : "**/dashboard");
}
export async function expectAccessible(page: Page) {
  // A half-faded element fails contrast for a moment. Judge the settled page.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations.map(
      (v) =>
        `${v.id}: ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(" | ")}`,
    ),
  ).toEqual([]);
}
/** Collects anything the page logs as an error. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}
export const appPages = [
  "/dashboard",
  "/campaigns",
  "/campaigns/cmp_north",
  "/studio",
  "/studio/new",
  "/studio/crv_roof30",
  "/stormwatch",
  "/leads",
  "/billing",
  "/settings",
];
export const adminPages = [
  "/admin",
  ...[
    "campaigns",
    "creatives",
    "customers",
    "support",
    "providers",
    "reconciliation",
    "revenue",
    "jobs",
    "weather",
    "audit",
    "flags",
  ].map((p) => `/admin/${p}`),
];
export const publicPages = ["/", "/book-demo", "/privacy", "/terms", "/login", "/signup", "/reset-password"];
