import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { enter, expectAccessible } from "./helpers";

test("a visitor puts their name on the commercial and requests a demo", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Put your name on it").fill("Avery Plumbing");
  await expect(page.getByRole("img", { name: /Avery Plumbing/ }).first()).toBeVisible();
  await page.getByRole("link", { name: "Book a demo" }).first().click();
  await page.getByRole("button", { name: "Request a demo" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
  await page.getByLabel("Your name").fill("Sam Avery");
  await page.getByLabel("Business name").fill("Avery Plumbing");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByLabel("Phone").fill("9725550123");
  await page.getByRole("button", { name: "Request a demo" }).click();
  await expect(page.getByText("nothing was sent")).toBeVisible();
});

test("a new customer signs up, leaves onboarding, resumes and finishes", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Your name").fill("Pat Doyle");
  await page.getByLabel("Business name").fill("Doyle HVAC");
  await page.getByLabel("Email").fill("pat@example.com");
  await page.getByLabel("Password").fill("a-long-password");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your business" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.getByLabel("Trade").selectOption("hvac");
  await page.getByLabel("Website").fill("doylehvac.example.com");
  await page.getByLabel("Business phone").fill("817-555-0144");
  await page.getByLabel("Street address").fill("10 Main St");
  await page.getByLabel("City", { exact: true }).fill("Fort Worth");
  await page.getByLabel("ZIP code").fill("76102");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your brand" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Add" }).waitFor();
  await page.getByLabel("Add another service").fill("Duct cleaning");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Your services" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Duct cleaning" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "County", exact: true }).click();
  await page.getByLabel(/Find a county/).fill("Tarrant");
  await page
    .getByRole("button", { name: /Tarrant County/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Average job value").fill("6500");
  await page.getByLabel("Monthly advertising budget").fill("2500");
  await page.getByRole("button", { name: "Phone calls" }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a contractor builds and submits a campaign that is not shown as live", async ({ page }) => {
  await enter(page, "Contractor");
  await page.goto("/campaigns/new");
  await page.waitForURL(/draft=/);
  const next = () => page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /Phone calls/ }).click();
  await next();
  await page.getByRole("button", { name: "Roof repair" }).click();
  await next();
  await expect(
    page
      .getByRole("heading", { level: 1 })
      .or(page.getByRole("heading", { level: 2 }))
      .first(),
  ).toBeVisible();
  await expect(page.getByText("Selected areas")).toBeVisible();
  await expectAccessible(page);
  await next();
  await next();
  await page.getByRole("button", { name: /Use this.*roof over/ }).click();
  await next();
  await expect(page.getByText(/impressions/i).first()).toBeVisible();
  await next();
  const submit = page.getByRole("button", { name: /Submit/ });
  await expect(submit).toBeVisible();
  await expectAccessible(page);
  await submit.click();
  await expect(page).toHaveURL(/draft=/);
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await submit.click();
  await page.waitForURL(/\/campaigns\/(?!new)/);
  await expect(page.getByText("In review").first()).toBeVisible();
  await expect(page.getByText("Live", { exact: true })).toHaveCount(0);
});

test("a commercial is written, edited, rendered and approved", async ({ page }) => {
  await enter(page, "Contractor");
  await page.goto("/studio/new");
  await page.getByLabel("Name", { exact: true }).fill("Test spot");
  await page.getByRole("button", { name: "Write my commercial" }).click();
  await page.waitForURL(/studio\/crv/);
  await page.getByLabel("Headline").fill("Fresh roof. Fair price.");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "Request render" }).click();
  await expect(page.getByRole("heading", { name: "Rendering your commercial" })).toBeVisible();
  await page.getByRole("button", { name: "Approve commercial" }).click({ timeout: 25_000 });
  await expect(page.getByRole("heading", { name: "You approved this commercial" })).toBeVisible();
  await expect(page.getByText("Fresh roof. Fair price.")).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Fresh roof. Fair price./ })).toBeVisible();
});

test("photos upload into the library and wrong files are refused", async ({ page }) => {
  await enter(page, "Contractor");
  await page.goto("/settings");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  const input = page.locator("input[type=file]").first();
  await input.setInputFiles({ name: "virus.exe", mimeType: "application/x-msdownload", buffer: png });
  await expect(page.getByAltText("Your logo")).toHaveCount(0);
  await input.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByAltText("Your logo")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Business profile saved.")).toBeVisible();
});

test("StormWatch pause blocks activation, then approval sends to the provider", async ({ page }) => {
  await enter(page, "Contractor");
  await page.goto("/stormwatch");
  await page.getByRole("button", { name: "Pause everything" }).click();
  await expect(page.getByText("StormWatch is paused", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Review and approve" })).toBeDisabled();
  await page.getByRole("button", { name: "Resume StormWatch" }).click();
  await page.getByRole("button", { name: "Review and approve" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: /Approve up to/ }).click();
  await expect(page.getByRole("link", { name: "View campaign" })).toBeVisible();
});

test("an automatic trigger needs consent", async ({ page }) => {
  await enter(page, "Contractor");
  await page.goto("/stormwatch");
  await page.getByRole("button", { name: "New trigger" }).click();
  await expect(page.getByRole("radio", { name: /Ask me first/ })).toBeChecked();
  await page.getByLabel("Trigger name").fill("Freeze, Tarrant");
  await page.getByRole("button", { name: "Freezing" }).click();
  await page.getByRole("button", { name: "County", exact: true }).click();
  await page.getByLabel(/Find a county/).fill("Tarrant");
  await page
    .getByRole("button", { name: /Tarrant County/ })
    .first()
    .click();
  await page.getByLabel("Approved commercial").selectOption({ index: 1 });
  await page.getByRole("radio", { name: /Run automatically/ }).click();
  await page.getByRole("button", { name: "Save trigger" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("checkbox", { name: /may spend up to my caps/ }).check();
  await page.getByRole("button", { name: "Save trigger" }).click();
  await expect(page.getByRole("heading", { name: /Freeze, Tarrant/ })).toBeVisible();
  await expect(page.getByText("Runs automatically")).toBeVisible();
});

test("a lead is worked to a win and exported", async ({ page }) => {
  await enter(page, "Contractor");
  await page.goto("/leads");
  await page.getByRole("searchbox", { name: "Search leads" }).fill("Janelle Reyes");
  await page.getByRole("button", { name: "Janelle Reyes" }).click();
  const panel = page.getByRole("dialog");
  await expectAccessible(page);
  await panel.getByLabel("Status").selectOption("won");
  await panel.getByLabel("Final revenue").fill("8400");
  await panel.getByLabel("Final revenue").blur();
  await panel.getByLabel("New note").fill("=HYPERLINK(1) signed today");
  await panel.getByRole("button", { name: "Add note" }).click();
  await expect(panel.getByText("signed today")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("cell", { name: "$8,400" })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Export 1 as CSV/ }).click(),
  ]);
  const csv = await readFile(await download.path(), "utf8");
  expect(csv.split("\r\n")).toHaveLength(2);
  expect(csv).toContain("8400");
});

test("staff approve a campaign, which then waits for the provider", async ({ page }) => {
  await enter(page, "Administrator");
  await page.goto("/admin/campaigns");
  const card = page.getByRole("region", { name: "Denton County expansion" });
  await expect(card.getByRole("button", { name: /Approve and send/ })).toBeDisabled();
  for (const box of await card.getByRole("checkbox").all()) await box.check();
  await card.getByRole("button", { name: /Approve and send/ }).click();
  await expect(card).toHaveCount(0);
  await page.goto("/admin/audit");
  await expect(page.getByRole("cell", { name: /Denton County expansion/ }).first()).toBeVisible();
});

test("an outage shows an error that can be retried", async ({ page }) => {
  await enter(page, "Contractor");
  await page.evaluate(() => sessionStorage.setItem("ctv:fail", "leads.list"));
  await page.goto("/leads");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await page.evaluate(() => sessionStorage.removeItem("ctv:fail"));
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Leads" })).toBeVisible();
});

test("private pages ask you to log in and return you there", async ({ page }) => {
  await page.goto("/leads");
  await page.waitForURL(/\/login\?next=%2Fleads/);
  await page.getByRole("button", { name: "Contractor" }).click();
  await page.waitForURL("**/leads");
  await page.goto("/admin");
  await page.waitForURL("**/dashboard");
});
