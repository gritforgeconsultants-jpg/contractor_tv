import { type ApiError, api as registry, voiceoverFit, type Endpoint } from "@ctv/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, today } from "@/lib/dates";
import { api } from "./index";
import { createClient } from "./client";
import { createHttpTransport } from "./http";
import { resetDemo } from "./mock";

const range = { from: addDays(today(), -30), to: today() };
beforeEach(async () => {
  await resetDemo(false);
  await api.auth.demoLogin({ as: "contractor" });
});

describe("mock adapter honors the contract", () => {
  it("answers every read endpoint with a valid shape", async () => {
    // The client validates output against the registry, so resolving is the assertion.
    const special: Record<string, unknown> = {
      "dashboard.get": range,
      "geo.search": { query: "plano" },
      "providers.audiences": { providerId: "prv_exchange" },
      "campaigns.get": { id: "cmp_north" },
      "campaigns.getDraft": { id: (await api.campaigns.createDraft({})).id },
      "creatives.get": { id: "crv_roof30" },
    };
    await api.auth.demoLogin({ as: "admin" });
    const reads = Object.entries(registry).flatMap(([g, es]) =>
      Object.entries(es as Record<string, Endpoint>)
        .filter(([, e]) => e.method === "GET")
        .map(([n]) => [g, n] as const),
    );
    expect(reads.length).toBeGreaterThan(20);
    for (const [g, n] of reads) {
      const call = (api as unknown as Record<string, Record<string, (i?: unknown) => Promise<unknown>>>)[g]![
        n
      ]!;
      await expect(call(special[`${g}.${n}`]), `${g}.${n}`).resolves.toBeDefined();
    }
  });

  it("keeps contractors out of admin data", async () => {
    await expect(api.admin.overview()).rejects.toMatchObject({ code: "forbidden" });
    await api.auth.logout();
    await expect(api.leads.list()).rejects.toMatchObject({ code: "unauthenticated" });
  });
});

describe("campaign lifecycle", () => {
  async function submitDraft() {
    const draft = await api.campaigns.createDraft({});
    const values = {
      ...draft.values,
      name: "Test campaign",
      objective: "phone_calls" as const,
      services: ["Roof repair"],
      creativeId: "crv_roof30",
    };
    await api.campaigns.saveDraft({ id: draft.id, step: 6, values });
    const quote = await api.campaigns.quote(values);
    return {
      draft,
      quote,
      submit: (total: number) =>
        api.campaigns.submit({
          draftId: draft.id,
          acceptTerms: true,
          confirmCreativeRights: true,
          acknowledgedTotalCents: total,
        }),
    };
  }
  it("submits into review, never live, and is idempotent", async () => {
    const { quote, submit } = await submitDraft();
    const campaign = await submit(quote.totalCents);
    expect(campaign.status).toBe("in_review");
    expect(campaign.providerConfirmation).toBeNull();
    expect((await submit(quote.totalCents)).id).toBe(campaign.id);
    expect((await api.campaigns.list()).filter((c) => c.name === "Test campaign")).toHaveLength(1);
  });
  it("rejects a total the customer did not see", async () => {
    const { quote, submit } = await submitDraft();
    await expect(submit(quote.totalCents - 100)).rejects.toMatchObject({ code: "conflict" });
  });
  it("goes to the provider after approval, not to live", async () => {
    const { quote, submit } = await submitDraft();
    const { id } = await submit(quote.totalCents);
    await api.auth.demoLogin({ as: "admin" });
    await api.admin.decideCampaign({ id, decision: "approve" });
    await api.auth.demoLogin({ as: "contractor" });
    expect((await api.campaigns.get({ id })).status).toBe("submitted_to_provider");
  });
  it("itemizes a quote that adds up", async () => {
    const { quote } = await submitDraft();
    expect(quote.lines.reduce((s, l) => s + l.amountCents, 0)).toBe(quote.totalCents);
    expect(quote.impressions.low).toBeLessThan(quote.impressions.high);
  });
});

describe("geography", () => {
  it("does not double count overlapping areas", async () => {
    const [plano] = await api.geo.search({ query: "Plano", type: "city" });
    const [collin] = await api.geo.search({ query: "Collin", type: "county" });
    const both = await api.geo.summarize({
      include: [
        { ...plano!, type: "city" },
        { ...collin!, type: "county" },
      ],
      exclude: [],
    });
    const county = await api.geo.summarize({ include: [{ ...collin!, type: "county" }], exclude: [] });
    expect(both.estimatedHouseholds).toBe(county.estimatedHouseholds);
    const without = await api.geo.summarize({
      include: [{ ...collin!, type: "county" }],
      exclude: [{ ...plano!, type: "city" }],
    });
    expect(without.zipCount).toBeLessThan(county.zipCount);
  });
});

describe("commercials", () => {
  it("ships templates whose voiceover fits every scene", async () => {
    for (const t of await api.creatives.templates())
      for (const scenes of [t.scenes.s15, t.scenes.s30]) {
        expect([15, 30]).toContain(scenes.reduce((s, x) => s + x.durationSec, 0));
        for (const s of scenes)
          expect(
            voiceoverFit(s.voiceover.replaceAll("{business}", "Ridgeline Roofing"), s.durationSec).fits,
            `${t.industry}/${s.label}`,
          ).toBe(true);
      }
  });
  it("locks approved commercials and refuses stale saves", async () => {
    const approved = await api.creatives.get({ id: "crv_roof30" });
    await expect(api.creatives.save(approved)).rejects.toMatchObject({ code: "conflict" });
    const copy = await api.creatives.duplicate({ id: approved.id });
    await api.creatives.save(copy);
    await expect(api.creatives.save(copy)).rejects.toMatchObject({ code: "conflict" });
  });
});

describe("StormWatch", () => {
  it("will not activate while paused", async () => {
    await api.storm.setPaused({ paused: true });
    await expect(api.storm.decideMatch({ id: "mat_1", approve: true })).rejects.toMatchObject({
      code: "conflict",
    });
    await api.storm.setPaused({ paused: false });
    const match = await api.storm.decideMatch({ id: "mat_1", approve: true });
    expect((await api.campaigns.get({ id: match.campaignId! })).status).toBe("submitted_to_provider");
  });
});

describe("dashboard", () => {
  it("reports unavailable, not zero, when nothing ran", async () => {
    await api.auth.signup({
      fullName: "New Owner",
      businessName: "New Co",
      email: "new@example.com",
      password: "a-long-password",
      acceptTerms: true,
    });
    const d = await api.dashboard.get(range);
    for (const m of Object.values(d.metrics))
      expect(m).toMatchObject({ value: null, provenance: "unavailable" });
  });
});

describe("HTTP adapter", () => {
  const client = (fetcher: typeof fetch) => createClient(async () => createHttpTransport("/api/v1", fetcher));
  it("fills path parameters, sends a query for GET and a body for POST", async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push([url, init]);
      return Response.json(url.includes("search") ? [] : { ok: true });
    }) as unknown as typeof fetch;
    const http = client(fetcher);
    await http.geo.search({ query: "fort worth", type: "city" });
    await http.geo.deleteTerritory({ id: "a/b" });
    await http.admin.setFlag({ key: "x", enabled: true });
    expect(calls[0]![0]).toBe("/api/v1/geo/search?query=fort+worth&type=city");
    expect(calls[1]![0]).toBe("/api/v1/territories/a%2Fb");
    expect(calls[2]![0]).toBe("/api/v1/admin/flags/x");
    expect(JSON.parse(calls[2]![1]!.body as string)).toEqual({ key: "x", enabled: true });
  });
  it("maps error bodies, bare statuses, bad shapes and network failures", async () => {
    const errors = async (r: () => Promise<Response>) =>
      client(r as unknown as typeof fetch)
        .leads.list()
        .catch((e: ApiError) => e);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await errors(async () =>
        Response.json({ error: { code: "payment_required", message: "Card declined" } }, { status: 402 }),
      ),
    ).toMatchObject({ code: "payment_required", message: "Card declined" });
    expect(await errors(async () => new Response("<html>", { status: 503 }))).toMatchObject({
      code: "unavailable",
    });
    expect(await errors(async () => Response.json([{ nope: 1 }]))).toMatchObject({ code: "internal" });
    expect(await errors(async () => Promise.reject(new TypeError("offline")))).toMatchObject({
      code: "unavailable",
    });
  });
  it("rejects invalid input before any request", async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    await expect(client(fetcher).auth.login({ email: "nope", password: "x" })).rejects.toMatchObject({
      code: "validation_failed",
      fieldErrors: { email: "Enter a valid email address" },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
