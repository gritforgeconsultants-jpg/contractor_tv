import { describe, expect, it } from "vitest";
import {
  BudgetStep,
  CreateUploadInput,
  Metric,
  SaveTriggerInput,
  WebUrl,
  api,
  isConfirmedLive,
  voiceoverFit,
  type Endpoint,
} from "./index";

describe("Metric", () => {
  it("refuses a zero that stands in for missing data", () => {
    expect(Metric.safeParse({ value: 0, provenance: "unavailable", source: "x" }).success).toBe(false);
    expect(Metric.safeParse({ value: null, provenance: "actual", source: "x" }).success).toBe(false);
    expect(Metric.safeParse({ value: null, provenance: "unavailable", source: "x" }).success).toBe(true);
  });
});

describe("WebUrl", () => {
  it("adds https and rejects script URLs", () => {
    expect(WebUrl.parse("example.com")).toBe("https://example.com");
    expect(WebUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(WebUrl.safeParse("not a site").success).toBe(false);
  });
});

describe("BudgetStep", () => {
  const base = { budgetType: "monthly" as const, mediaBudgetCents: 100_000, startDate: "2027-01-10" };
  it("needs an end date for a total budget, after the start", () => {
    expect(BudgetStep.safeParse(base).success).toBe(true);
    expect(BudgetStep.safeParse({ ...base, budgetType: "total" }).success).toBe(false);
    expect(BudgetStep.safeParse({ ...base, endDate: "2027-01-09" }).success).toBe(false);
  });
});

describe("StormWatch triggers", () => {
  const trigger = {
    name: "Hail",
    enabled: true,
    hazards: ["hail" as const],
    minimumEvidence: "warning" as const,
    areas: [
      {
        id: "zip:75201",
        type: "zip" as const,
        name: "75201",
        detail: "Dallas",
        center: [-96.8, 32.8] as [number, number],
        estimatedHouseholds: 1,
      },
    ],
    creativeId: "c1",
    dailyBudgetCents: 10_000,
    eventBudgetCapCents: 50_000,
    monthlyBudgetCapCents: 100_000,
    durationDays: 5,
  };
  it("defaults to manual approval", () => {
    expect(SaveTriggerInput.parse(trigger).activation).toBe("manual");
  });
  it("requires explicit consent for automatic activation", () => {
    expect(SaveTriggerInput.safeParse({ ...trigger, activation: "automatic" }).success).toBe(false);
    expect(
      SaveTriggerInput.safeParse({ ...trigger, activation: "automatic", consentToAutomatic: true }).success,
    ).toBe(true);
  });
  it("keeps the caps ordered", () => {
    expect(SaveTriggerInput.safeParse({ ...trigger, eventBudgetCapCents: 5_000 }).success).toBe(false);
    expect(SaveTriggerInput.safeParse({ ...trigger, monthlyBudgetCapCents: 20_000 }).success).toBe(false);
  });
});

describe("uploads", () => {
  it("rejects SVG logos and oversized files", () => {
    expect(
      CreateUploadInput.safeParse({ kind: "logo", name: "a.svg", mimeType: "image/svg+xml", sizeBytes: 10 })
        .success,
    ).toBe(false);
    expect(
      CreateUploadInput.safeParse({ kind: "logo", name: "a.png", mimeType: "image/png", sizeBytes: 9e9 })
        .success,
    ).toBe(false);
  });
});

describe("isConfirmedLive", () => {
  it("needs a delivering confirmation, not just a status", () => {
    const confirmation = { providerId: "p", externalCampaignId: "x", confirmedAt: "2027-01-01T00:00:00Z" };
    expect(isConfirmedLive({ status: "live", providerConfirmation: null })).toBe(false);
    expect(
      isConfirmedLive({ status: "live", providerConfirmation: { ...confirmation, status: "received" } }),
    ).toBe(false);
    expect(
      isConfirmedLive({ status: "live", providerConfirmation: { ...confirmation, status: "delivering" } }),
    ).toBe(true);
  });
});

describe("voiceoverFit", () => {
  it("flags a read that runs long", () => {
    expect(voiceoverFit("one two three four five", 2).fits).toBe(true);
    expect(voiceoverFit("one two three four five six seven", 2).fits).toBe(false);
    expect(voiceoverFit("  ", 2).words).toBe(0);
  });
});

describe("api registry", () => {
  it("has no duplicate routes and guards every admin path", () => {
    const all = Object.values(api).flatMap((g) => Object.values(g) as Endpoint[]);
    const routes = all.map((e) => `${e.method} ${e.path}`);
    expect(new Set(routes).size).toBe(routes.length);
    for (const e of all) expect(e.path.startsWith("/admin")).toBe(e.auth === "admin");
  });
});
