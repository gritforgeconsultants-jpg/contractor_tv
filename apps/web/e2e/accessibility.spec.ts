import { expect, test } from "@playwright/test";
import { adminPages, appPages, enter, expectAccessible, publicPages, watchErrors } from "./helpers";

for (const [group, pages, as] of [
  ["public", publicPages, null],
  ["contractor", appPages, "Contractor"],
  ["admin", adminPages, "Administrator"],
] as const)
  for (const path of pages)
    test(`${group} ${path} has no accessibility violations or errors`, async ({ page }) => {
      const errors = watchErrors(page);
      if (as) await enter(page, as);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
      await expectAccessible(page);
      expect(errors).toEqual([]);
    });
