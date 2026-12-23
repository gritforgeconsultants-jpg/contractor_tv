import type { AdProvider, Campaign, Lead, Metric, Scene, Session, TargetArea } from "@ctv/contracts";
import { TooltipProvider } from "@ctv/ui";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { areaRegions } from "@/components/area-map";
import { toggleArea } from "@/components/area-picker";
import { mapColors } from "@/components/map/types";
import { MetricHeadline } from "@/components/metric";
import { redirectFor } from "@/components/session-gate";
import { CampaignStatusBadge } from "@/components/status";
import { fitToProvider } from "@/features/campaigns/wizard-steps";
import { filterLeads } from "@/features/leads/leads";
import { safeNext } from "@/features/marketing/auth-forms";
import { emptyBusiness } from "@/features/onboarding/business-fields";
import { onboardingErrors } from "@/features/onboarding/onboarding";
import { fitScenes, moveScene, newScene, renderProblems } from "@/features/studio/scenes";

describe("truth in status and numbers", () => {
  const live = { status: "live", providerConfirmation: null } as unknown as Campaign;
  it("does not say Live without a delivering provider", () => {
    const { rerender } = render(<CampaignStatusBadge campaign={live} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Waiting for provider")).toBeVisible();
    rerender(
      <CampaignStatusBadge
        campaign={{ ...live, providerConfirmation: { status: "delivering" } } as unknown as Campaign}
      />,
    );
    expect(screen.getByText("Live")).toBeVisible();
  });
  it("shows missing data as missing, never zero", () => {
    const metric = {
      value: null,
      previous: null,
      provenance: "unavailable",
      source: "None",
      note: "No data",
    } as unknown as Metric;
    render(
      <TooltipProvider>
        <dl>
          <MetricHeadline label="Leads" metric={metric} format="count" />
        </dl>
      </TooltipProvider>,
    );
    expect(screen.queryByText("0")).toBeNull();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
  });
});

describe("navigation", () => {
  const session = (role: string, onboardingComplete = true) =>
    ({
      activeAccountId: "a",
      onboardingComplete,
      memberships: [{ accountId: "a", role }],
    }) as unknown as Session;
  it("sends each person to the right area", () => {
    expect(redirectFor(null, "app", "/leads")).toBe("/login?next=%2Fleads");
    expect(redirectFor(session("owner"), "app", "/leads")).toBeNull();
    expect(redirectFor(session("owner", false), "app", "/leads")).toBe("/onboarding");
    expect(redirectFor(session("owner"), "onboarding", "/onboarding")).toBe("/dashboard");
    expect(redirectFor(session("owner"), "admin", "/admin")).toBe("/dashboard");
    expect(redirectFor(session("platform_admin"), "app", "/leads")).toBe("/admin");
  });
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", null])(
    "refuses to redirect to %s",
    (next) => {
      expect(safeNext(next, "/dashboard")).toBe("/dashboard");
    },
  );
  it("allows same-site paths", () => expect(safeNext("/leads?lead=1", "/dashboard")).toBe("/leads?lead=1"));
});

describe("areas", () => {
  const collin = {
    type: "county",
    id: "county:48085",
    name: "Collin County",
    center: [-96.57, 33.19],
  } as unknown as TargetArea;
  const plano = {
    type: "zip",
    id: "zip:75074",
    name: "75074",
    center: [-96.67, 33.03],
  } as unknown as TargetArea;
  it("toggles by id", () => {
    expect(toggleArea([], collin)).toEqual([collin]);
    expect(toggleArea([collin, plano], collin)).toEqual([plano]);
  });
  it("lets an exclusion win over an inclusion", () => {
    const region = areaRegions({ include: [collin], exclude: [plano] }).find((r) => r.id === plano.id);
    expect(region?.fill).toBe(mapColors.exclude);
  });
  it("drops and names what a provider cannot do", () => {
    const p = {
      capabilities: { targeting: ["zip"], exclusions: false, audiences: false, dayparting: true },
    } as unknown as AdProvider;
    const fit = fitToProvider(
      { include: [collin, plano], exclude: [plano], audienceIds: ["x"], dayparts: [] },
      p,
    );
    expect(fit.include).toEqual([plano]);
    expect(fit.dropped).toEqual(["some areas", "exclusions", "audiences"]);
  });
});

describe("commercial scenes", () => {
  const scenes = (...d: number[]): Scene[] =>
    d.map((durationSec, i) => ({ ...newScene(), id: String(i), durationSec }));
  it("reorders without losing scenes and ignores impossible moves", () => {
    const s = scenes(1, 2, 3);
    expect(moveScene(s, 0, 2).map((x) => x.id)).toEqual(["1", "2", "0"]);
    expect(moveScene(s, 0, -1)).toBe(s);
  });
  it.each([
    [[5, 5, 5], 30],
    [[1, 1, 13], 15],
    [[7, 7, 7, 7], 15],
    [[3, 3, 3, 3, 3, 3, 3, 3], 15],
  ])("fits %j to %i seconds", (d, target) => {
    const out = fitScenes(scenes(...d), target);
    expect(out.reduce((s, x) => s + x.durationSec, 0)).toBe(target);
    expect(Math.min(...out.map((x) => x.durationSec))).toBeGreaterThanOrEqual(1);
  });
  it("explains a commercial with no way to respond", () => {
    expect(renderProblems({ scenes: scenes(15), durationSec: 15, phone: "", qrUrl: "" }).join()).toMatch(
      /phone number or QR code/,
    );
  });
});

describe("onboarding", () => {
  it("reports only the current step", () => {
    const first = onboardingErrors(0, emptyBusiness).map(([p]) => p);
    expect(first).toContain("businessName");
    expect(first).toContain("address.zip");
    expect(first).not.toContain("services");
    expect(onboardingErrors(2, emptyBusiness)).toHaveLength(1);
  });
});

describe("lead filters", () => {
  const lead = (o: Partial<Lead>) =>
    ({
      name: "Ann",
      phone: "(972) 555-0100",
      email: null,
      city: "Plano",
      zip: "75074",
      service: "Roof repair",
      campaignName: null,
      status: "new",
      channel: "call",
      followUpAt: null,
      ...o,
    }) as Lead;
  const now = Date.parse("2026-06-01T12:00:00Z");
  const all = { view: "all", status: "", query: "" } as const;
  it("matches phone numbers however they are typed", () => {
    expect(filterLeads([lead({})], { ...all, query: "972-555" }, now)).toHaveLength(1);
    expect(filterLeads([lead({})], { ...all, query: "817" }, now)).toHaveLength(0);
  });
  it("lists only open follow-ups that are due", () => {
    const list = [
      lead({ followUpAt: "2026-05-30T00:00:00Z" }),
      lead({ followUpAt: "2026-07-30T00:00:00Z" }),
      lead({ followUpAt: "2026-05-30T00:00:00Z", status: "won" }),
    ];
    expect(filterLeads(list, { ...all, view: "followup" }, now)).toHaveLength(1);
  });
});
