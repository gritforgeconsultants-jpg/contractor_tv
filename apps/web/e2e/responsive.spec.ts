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
  await enter(page, "Administrator");
  await check(adminPages);
  expect(wide).toEqual([]);
});

test("the menu opens and navigates", async ({ page }) => {
  await enter(page, "Contractor");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Leads" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Leads" })).toBeVisible();
});
