import { expect, test } from "@playwright/test";
import { adminPages, appPages, enter, publicPages } from "./helpers";

test("no page scrolls sideways", async ({ page }) => {
  test.setTimeout(120_000);
  const wide: string[] = [];
  const check = async (paths: readonly string[]) => {
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (extra > 0) wide.push(`${path} by ${extra}px`);
    }
  };
  await check(publicPages);
  await enter(page, "Contractor");
  await check([...appPages, "/campaigns/new"]);
  // The scene editor only opens for a draft.
  await page.goto("/studio/crv_roof30");
  await page.getByRole("button", { name: "Edit a copy" }).click();
  await expect(page.getByRole("button", { name: "Request render" })).toBeVisible();
  const stage = page.getByRole("main").locator("canvas").first();
  const box = await stage.boundingBox();
  if (box!.x + box!.width > page.viewportSize()!.width) wide.push("the scene editor");
  await enter(page, "Administrator");
  await check(adminPages);
  expect(wide).toEqual([]);
});

test("the menu opens and navigates", async ({ page, isMobile, viewport }) => {
  test.skip(!isMobile && (viewport?.width ?? 0) >= 1024, "The sidebar is always open on desktop");
  await enter(page, "Contractor");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Leads" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Leads" })).toBeVisible();
});
