import {
  ApiError,
  type Api,
  type BusinessProfile,
  type Campaign,
  type CampaignQuote,
  type Creative,
  type Endpoint,
  type Session,
} from "@ctv/contracts";
import { get as idbGet, set as idbSet } from "idb-keyval";
import type { z } from "zod";
import { addDays, daysInRange, today } from "@/lib/dates";
import type { Transport } from "../client";
import { buildDashboard, monthToDateMedia, withMetrics } from "./analytics";
import { searchLocations, summarize } from "./geo";
import {
  audiences,
  blankTenant,
  demoBusiness,
  demoTenant,
  emptyCampaignMetrics,
  makeCreative,
  music,
  providers,
  seedAdmin,
  seedWeather,
  voices,
  type AdminState,
  type Tenant,
} from "./seed";
import { fillScenes, templateFor, templates } from "@/data/templates";

/**
 * An in-browser stand-in for the backend. State persists in IndexedDB so a refresh keeps your work.
 * The rules here exist to make the screens behave. They are NOT the specification; see docs/BACKEND_HANDOFF.md.
 */
interface MockState {
  version: number;
  seededAt: number;
  session: Session | null;
  tenantKey: "demo" | "fresh";
  freshEmail: string | null;
  demo: Tenant;
  fresh: Tenant | null;
  admin: AdminState;
  /** When simulated background work began, by creative or campaign id. */
  timers: Record<string, number>;
}
const VERSION = 1;
const KEY = "contractortv-demo";
const MAX_AGE_MS = 14 * 86_400_000;
const RENDER_MS = 6_000;
const PROVIDER_CONFIRM_MS = 6_000;

const seed = (): MockState => ({
  version: VERSION,
  seededAt: Date.now(),
  session: null,
  tenantKey: "demo",
  freshEmail: null,
  demo: demoTenant(),
  fresh: null,
  admin: seedAdmin(),
  timers: {},
});

let state: MockState | undefined;
async function load(): Promise<MockState> {
  if (state) return state;
  const saved = await idbGet<MockState>(KEY).catch(() => undefined);
  state ??= saved?.version === VERSION && Date.now() - saved.seededAt < MAX_AGE_MS ? saved : seed();
  return state;
}
export async function resetDemo(keepSession = true): Promise<void> {
  const session = keepSession ? (state?.session ?? null) : null;
  const next = seed();
  if (session?.onboardingComplete) next.session = session;
  state = next;
  await idbSet(KEY, state);
}

const now = () => new Date().toISOString();
const id = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
const ok = { ok: true } as const;
const missing = (what: string) =>
  new ApiError("not_found", `We could not find that ${what}. It may have been deleted.`);
function find<T extends { id: string }>(list: T[], key: string, what: string): T {
  const item = list.find((x) => x.id === key);
  if (!item) throw missing(what);
  return item;
}
const upsert = <T extends { id: string }>(list: T[], item: T) => {
  const i = list.findIndex((x) => x.id === item.id);
  if (i < 0) list.unshift(item);
  else list[i] = item;
  return item;
};
const audit = (s: MockState, action: string, target: string) =>
  s.admin.audit.unshift({
    id: id("aud"),
    actor: s.session?.user.email ?? "system",
    action,
    target,
    at: now(),
  });

function session(
  fullName: string,
  email: string,
  accountName: string,
  role: "owner" | "platform_admin",
  onboardingComplete: boolean,
): Session {
  return {
    user: { id: "usr_owner", email, fullName },
    memberships: [{ accountId: "acc_demo", accountName, role }],
    activeAccountId: "acc_demo",
    onboardingComplete,
    expiresAt: new Date(Date.now() + 12 * 3_600_000).toISOString(),
    isDemo: true,
  };
}

/** Advances simulated renders and provider confirmations by elapsed time. */
function tick(s: MockState) {
  for (const t of [s.demo, s.fresh]) {
    if (!t) continue;
    for (const c of t.creatives) {
      if (c.status !== "queued" && c.status !== "rendering") continue;
      const elapsed = Date.now() - (s.timers[c.id] ?? 0);
      if (elapsed >= RENDER_MS)
        Object.assign(c, { status: "ready_for_approval", renderProgress: null, updatedAt: now() });
      else if (elapsed > 1_000)
        Object.assign(c, { status: "rendering", renderProgress: Math.round((elapsed / RENDER_MS) * 100) });
    }
    for (const c of t.campaigns) {
      if (c.status !== "submitted_to_provider" || Date.now() - (s.timers[c.id] ?? 0) < PROVIDER_CONFIRM_MS)
        continue;
      c.status = "scheduled";
      c.providerConfirmation = {
        providerId: c.providerId,
        externalCampaignId: `DEMO-${c.id.slice(-5)}`,
        status: "scheduled",
        confirmedAt: now(),
      };
      audit(s, "Provider confirmed schedule", c.name);
    }
  }
}

function quote(input: z.output<Api["campaigns"]["quote"]["input"]>, t: Tenant): CampaignQuote {
  const provider = find(providers, input.providerId, "provider");
  const plan = find(t.billing.plans, t.billing.subscription.planId, "plan");
  const area = summarize(input.include, input.exclude);
  const surcharge = input.audienceIds.reduce(
    (s, a) => s + (audiences.find((x) => x.id === a)?.cpmSurchargeCents ?? 0),
    0,
  );
  const prime =
    input.dayparts.length > 0 && input.dayparts.length <= 2 && input.dayparts.includes("prime_time")
      ? 1.15
      : 1;
  const cpm = { low: Math.round((2800 + surcharge) * prime), high: Math.round((4200 + surcharge) * prime) };
  const impressions = {
    low: Math.round((input.mediaBudgetCents / cpm.high) * 1000),
    high: Math.round((input.mediaBudgetCents / cpm.low) * 1000),
  };
  const streaming = Math.round(area.estimatedHouseholds * 0.72);
  const reach = {
    low: Math.min(streaming, Math.round(impressions.low / input.targetFrequency)),
    high: Math.min(streaming, Math.round(impressions.high / input.targetFrequency)),
  };

  const creative = t.creatives.find((c) => c.id === input.creativeId);
  const unused =
    plan.includedCommercials -
    t.creatives.filter((c) => c.origin !== "upload" && c.status !== "draft").length;
  const production =
    creative &&
    creative.origin !== "upload" &&
    !t.campaigns.some((c) => c.creativeId === creative.id) &&
    unused < 0
      ? 9_900
      : 0;
  const lines: CampaignQuote["lines"] = [
    {
      kind: "media",
      label: "Advertising spend",
      amountCents: input.mediaBudgetCents,
      detail: "Pays for ad time on streaming TV.",
    },
    {
      kind: "platform_fee",
      label: `Platform fee (${plan.platformFeePercent}%)`,
      amountCents: Math.round((input.mediaBudgetCents * plan.platformFeePercent) / 100),
      detail: `Your ${plan.name} plan rate.`,
    },
    {
      kind: "production",
      label: "Commercial production",
      amountCents: production,
      detail: production
        ? "One render beyond your plan."
        : creative?.origin === "upload"
          ? "You supplied the commercial."
          : "Included in your plan.",
    },
  ];
  const warnings = [...area.warnings];
  const days = input.endDate ? daysInRange(input.startDate, input.endDate) : 30;
  const monthly =
    input.budgetType === "monthly"
      ? input.mediaBudgetCents
      : Math.round((input.mediaBudgetCents / Math.max(days, 1)) * 30);
  const min = provider.capabilities.minimumMonthlyMediaCents;
  if (monthly < min)
    warnings.push(
      `${provider.name} needs at least $${(min / 100).toLocaleString("en-US")} a month. Raise your budget or choose another provider.`,
    );
  if (streaming && impressions.low / streaming > 12)
    warnings.push(
      "This budget is large for the area. The same homes would see your ad many times. Consider a wider area.",
    );
  if (streaming && impressions.high / streaming < 1)
    warnings.push(
      "This budget is thin for the area. Most homes would see your ad once or not at all. Consider a smaller area.",
    );
  return {
    lines,
    totalCents: lines.reduce((s, l) => s + l.amountCents, 0),
    billingPeriod: input.budgetType === "monthly" ? "month" : "campaign",
    cpmCents: cpm,
    impressions,
    reach,
    assumptions: [
      `Each home sees the ad about ${input.targetFrequency} times.`,
      "72% of homes in the area can be reached on streaming TV.",
      "Prices move with demand. These are demonstration rates, not provider quotes.",
    ],
    warnings,
    provenance: "estimated",
  };
}

function validateAgainstProvider(v: {
  providerId: string;
  include: { type: string }[];
  exclude: unknown[];
  audienceIds: string[];
  dayparts: string[];
}) {
  const p = find(providers, v.providerId, "provider");
  const bad = v.include.find((a) => !(p.capabilities.targeting as string[]).includes(a.type));
  if (bad) throw new ApiError("unsupported_by_provider", `${p.name} cannot target by ${bad.type}.`);
  if (v.exclude.length && !p.capabilities.exclusions)
    throw new ApiError("unsupported_by_provider", `${p.name} does not support exclusions.`);
  if (v.audienceIds.length && !p.capabilities.audiences)
    throw new ApiError("unsupported_by_provider", `${p.name} does not support audiences.`);
  if (v.dayparts.length && !p.capabilities.dayparting)
    throw new ApiError("unsupported_by_provider", `${p.name} does not support time-of-day scheduling.`);
}

const locked: Creative["status"][] = ["queued", "rendering", "approved"];

type Handlers = {
  [G in keyof Api]: {
    [K in keyof Api[G]]: Api[G][K] extends Endpoint<infer I, infer O>
      ? (input: z.output<I>, s: MockState, t: Tenant) => z.input<O> | Promise<z.input<O>>
      : never;
  };
};

const handlers: Handlers = {
  auth: {
    session: (_, s) => (s.session && s.session.expiresAt > now() ? s.session : (s.session = null)),
    login: ({ email }, s) => {
      const isFresh = Boolean(s.fresh && email.toLowerCase() === s.freshEmail);
      s.tenantKey = isFresh ? "fresh" : "demo";
      const t = isFresh ? s.fresh! : s.demo;
      const owner = t.team[0]!;
      return (s.session = session(
        owner.fullName,
        email,
        t.business?.businessName ?? "New business",
        "owner",
        Boolean(t.business),
      ));
    },
    signup: ({ fullName, email, businessName }, s) => {
      s.fresh = blankTenant({ fullName, email }, businessName);
      s.freshEmail = email.toLowerCase();
      s.tenantKey = "fresh";
      return (s.session = session(fullName, email, businessName, "owner", false));
    },
    demoLogin: ({ as }, s) => {
      s.tenantKey = "demo";
      return (s.session =
        as === "admin"
          ? session("Demo Administrator", "admin@demo.example.com", "ContractorTV", "platform_admin", true)
          : session(
              demoBusiness.contactName,
              demoBusiness.contactEmail,
              demoBusiness.businessName,
              "owner",
              true,
            ));
    },
    logout: (_, s) => ((s.session = null), ok),
    requestPasswordReset: () => ok,
  },
  marketing: { requestDemo: () => ok },
  onboarding: {
    get: (_, __, t) => t.onboarding,
    save: (input, _, t) => (t.onboarding = { ...input, updatedAt: now() }),
    complete: (input, s, t) => {
      t.business = withLogo(input, t);
      t.team[0]!.fullName = input.contactName;
      if (!t.territories.length)
        t.territories.push({ id: id("ter"), name: "Service area", include: input.serviceAreas, exclude: [] });
      if (s.session) {
        s.session.onboardingComplete = true;
        s.session.memberships[0]!.accountName = input.businessName;
      }
      return t.business;
    },
  },
  business: {
    get: (_, __, t) => requireBusiness(t),
    update: (input, s, t) => {
      if (s.session) s.session.memberships[0]!.accountName = input.businessName;
      return (t.business = withLogo(input, t));
    },
    team: (_, __, t) => t.team,
    invite: ({ email, role }, _, t) => {
      if (t.team.some((m) => m.email.toLowerCase() === email.toLowerCase()))
        throw new ApiError("conflict", "That person is already on your team.", {
          email: "Already on your team",
        });
      const member = { id: id("usr"), fullName: "Invited teammate", email, role, status: "invited" as const };
      t.team.push(member);
      return member;
    },
    removeMember: ({ id: key }, _, t) => {
      if (find(t.team, key, "teammate").role === "owner")
        throw new ApiError("forbidden", "The account owner cannot be removed.");
      t.team = t.team.filter((m) => m.id !== key);
      return ok;
    },
  },
  geo: {
    search: ({ query, type }) => searchLocations(query, type),
    summarize: ({ include, exclude }) => summarize(include, exclude),
    territories: (_, __, t) => t.territories,
    saveTerritory: (input, _, t) => {
      const territory = { ...input, id: id("ter") };
      t.territories.push(territory);
      return territory;
    },
    deleteTerritory: ({ id: key }, _, t) => ((t.territories = t.territories.filter((x) => x.id !== key)), ok),
  },
  providers: {
    list: () => providers,
    audiences: ({ providerId }) => audiences.filter((a) => a.providerId === providerId),
  },
  dashboard: {
    get: (range, _, t) =>
      buildDashboard(
        t,
        range,
        find(t.billing.plans, t.billing.subscription.planId, "plan").platformFeePercent,
      ),
  },
  campaigns: {
    list: (_, __, t) =>
      [...t.campaigns]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((c) => withMetrics(c, t.leads)),
    get: ({ id: key }, _, t) => withMetrics(find(t.campaigns, key, "campaign"), t.leads),
    drafts: (_, __, t) => t.drafts,
    getDraft: ({ id: key }, _, t) => find(t.drafts, key, "draft"),
    createDraft: ({ creativeId, fromCampaignId }, _, t) => {
      const b = requireBusiness(t);
      const from = fromCampaignId ? find(t.campaigns, fromCampaignId, "campaign") : null;
      const territory = t.territories[0];
      return upsert(t.drafts, {
        id: id("drf"),
        step: 0,
        updatedAt: now(),
        values: {
          name: from?.name ?? "",
          objective: from?.objective ?? null,
          services: from?.services ?? [],
          offer: from?.offer ?? "",
          callToAction: from?.callToAction ?? "Call for a free estimate",
          landingPage: from?.landingPage ?? b.website,
          trackingPhone: from?.trackingPhone ?? "(972) 555-0190",
          providerId: from?.providerId ?? providers[0]!.id,
          include: from?.include ?? territory?.include ?? [],
          exclude: from?.exclude ?? territory?.exclude ?? [],
          audienceIds: from?.audienceIds ?? [],
          creativeId: creativeId ?? from?.creativeId ?? "",
          budgetType: from?.budgetType ?? "monthly",
          mediaBudgetCents: from?.mediaBudgetCents ?? Math.max(b.monthlyBudgetCents, 100_000),
          startDate: addDays(today(), 7),
          endDate: null,
          dayparts: from?.dayparts ?? [],
        },
      });
    },
    saveDraft: (input, _, t) => {
      find(t.drafts, input.id, "draft");
      return upsert(t.drafts, { ...input, updatedAt: now() });
    },
    deleteDraft: ({ id: key }, _, t) => ((t.drafts = t.drafts.filter((d) => d.id !== key)), ok),
    quote: (input, _, t) => quote(input, t),
    submit: ({ draftId, acknowledgedTotalCents }, s, t) => {
      const already = t.campaigns.find((c) => c.id === draftId.replace("drf", "cmp"));
      if (already) return already;
      const { values: v } = find(t.drafts, draftId, "draft");
      if (!v.objective || !v.include.length)
        throw new ApiError("validation_failed", "Finish every step before you submit.");
      validateAgainstProvider(v);
      const creative = find(t.creatives, v.creativeId, "commercial");
      if (creative.status !== "approved")
        throw new ApiError("conflict", "Approve the commercial before you submit this campaign.");
      const priced = quote({ ...v, targetFrequency: 4 }, t);
      if (priced.totalCents !== acknowledgedTotalCents)
        throw new ApiError(
          "conflict",
          "The price changed since you last saw it. Review the new total and submit again.",
        );
      if (!t.billing.paymentMethods.length)
        throw new ApiError(
          "payment_required",
          "Add a payment method in Billing before you submit. You are not charged until your ads run.",
        );
      const { objective, ...rest } = v;
      const campaign: Campaign = {
        ...rest,
        id: draftId.replace("drf", "cmp"),
        objective,
        status: "in_review",
        providerConfirmation: null,
        reviewNote: null,
        source: "manual",
        createdAt: now(),
        metrics: emptyCampaignMetrics(),
        pacing: null,
      };
      t.campaigns.unshift(campaign);
      t.drafts = t.drafts.filter((d) => d.id !== draftId);
      audit(s, "Submitted campaign", campaign.name);
      return campaign;
    },
    pause: ({ id: key }, _, t) => {
      const c = find(t.campaigns, key, "campaign");
      if (c.status !== "live" || !c.providerConfirmation)
        throw new ApiError("conflict", "Only a live campaign can be paused.");
      c.status = "paused";
      c.providerConfirmation = { ...c.providerConfirmation, status: "paused", confirmedAt: now() };
      return withMetrics(c, t.leads);
    },
    resume: ({ id: key }, _, t) => {
      const c = find(t.campaigns, key, "campaign");
      if (c.status !== "paused" || !c.providerConfirmation)
        throw new ApiError("conflict", "Only a paused campaign can be resumed.");
      if (c.source === "stormwatch" && t.storm.paused)
        throw new ApiError("conflict", "StormWatch is paused. Resume StormWatch first.");
      c.status = "live";
      c.providerConfirmation = { ...c.providerConfirmation, status: "delivering", confirmedAt: now() };
      return withMetrics(c, t.leads);
    },
  },
  assets: {
    list: (_, __, t) => t.assets.filter((a) => a.status === "ready"),
    createUpload: (input, _, t) => {
      const asset = { ...input, id: id("ast"), url: "", status: "uploading" as const, createdAt: now() };
      t.assets.unshift(asset);
      return { asset, uploadUrl: "mock:upload" };
    },
    completeUpload: ({ id: key }, _, t) => {
      const a = find(t.assets, key, "file");
      a.status = a.url ? "ready" : "failed";
      if (a.status === "failed")
        throw new ApiError("validation_failed", `${a.name} could not be read. Try another file.`);
      return a;
    },
    remove: ({ id: key }, _, t) => {
      const user = t.creatives.find(
        (c) => c.videoAssetId === key || c.logoAssetId === key || c.scenes.some((x) => x.assetId === key),
      );
      if (user) throw new ApiError("conflict", `"${user.name}" uses this file. Remove it there first.`);
      if (t.business?.logoAssetId === key)
        throw new ApiError("conflict", "This is your company logo. Change it in Settings first.");
      t.assets = t.assets.filter((a) => a.id !== key);
      return ok;
    },
  },
  creatives: {
    list: (_, __, t) => [...t.creatives].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    get: ({ id: key }, _, t) => find(t.creatives, key, "commercial"),
    templates: () => templates,
    voices: () => ({ voices, music }),
    create: (input, _, t) => {
      const b = requireBusiness(t);
      const template = input.templateId
        ? find(templates, input.templateId, "template")
        : templateFor(b.industry);
      if (input.origin === "upload" && !input.videoAssetId)
        throw new ApiError("validation_failed", "Upload a video first.");
      const base = {
        id: id("crv"),
        name: input.name,
        origin: input.origin,
        durationSec: input.durationSec,
        objective: input.objective,
        offer: input.offer,
        updatedAt: now(),
      };
      return upsert(
        t.creatives,
        input.origin === "upload"
          ? makeCreative(b, { ...base, videoAssetId: input.videoAssetId, status: "ready_for_approval" })
          : makeCreative(b, {
              ...base,
              industry: input.origin === "template" ? template.industry : b.industry,
              scenes: fillScenes(
                input.durationSec === 15 ? template.scenes.s15 : template.scenes.s30,
                { businessName: b.businessName, offer: input.offer },
                base.id,
              ),
            }),
      );
    },
    save: (input, _, t) => {
      const current = find(t.creatives, input.id, "commercial");
      if (locked.includes(current.status))
        throw new ApiError("conflict", "This commercial is locked. Make a copy to change it.");
      if (current.revision !== input.revision)
        throw new ApiError(
          "conflict",
          "This commercial changed in another window. Reload to see the latest version.",
        );
      return upsert(t.creatives, {
        ...input,
        status: "draft",
        platformReview: "not_submitted",
        rejectionReason: null,
        revision: current.revision + 1,
        updatedAt: now(),
      });
    },
    generateScript: ({ creativeId, tone, keyPoints }, _, t) => {
      const c = find(t.creatives, creativeId, "commercial");
      const template = templateFor(c.industry);
      const scenes = fillScenes(c.durationSec === 15 ? template.scenes.s15 : template.scenes.s30, c, c.id);
      const opener = {
        trustworthy: null,
        urgent: "Do not put this off another season.",
        friendly: "Hey neighbor. Got a minute?",
      }[tone];
      if (opener)
        scenes[0]!.voiceover = `${opener} ${scenes[0]!.voiceover}`
          .split(" ")
          .slice(0, Math.floor(scenes[0]!.durationSec * 2.5))
          .join(" ")
          .replace(/[,\s]+$/, "")
          .replace(/([^.?!])$/, "$1.");
      const point = keyPoints
        .split(/[\n.]/)
        .map((p) => p.trim())
        .find(Boolean);
      if (point && scenes.length > 2) scenes[scenes.length - 2]!.headline = point.slice(0, 60);
      return { scenes };
    },
    requestRender: ({ id: key }, s, t) => {
      const c = find(t.creatives, key, "commercial");
      if (locked.includes(c.status))
        throw new ApiError("conflict", "This commercial is already rendered or in progress.");
      const total = c.scenes.reduce((sum, x) => sum + x.durationSec, 0);
      if (Math.abs(total - c.durationSec) > 0.01)
        throw new ApiError(
          "validation_failed",
          `Scenes add up to ${total} seconds. They must equal ${c.durationSec}.`,
        );
      s.timers[c.id] = Date.now();
      return Object.assign(c, {
        status: "queued" as const,
        renderProgress: 0,
        rejectionReason: null,
        updatedAt: now(),
      });
    },
    approve: ({ id: key }, s, t) => {
      const c = find(t.creatives, key, "commercial");
      if (c.status !== "ready_for_approval")
        throw new ApiError("conflict", "Render this commercial before approving it.");
      audit(s, "Customer approved commercial", c.name);
      return Object.assign(c, {
        status: "approved" as const,
        platformReview: "pending" as const,
        updatedAt: now(),
      });
    },
    reject: ({ id: key, reason }, _, t) => {
      const c = find(t.creatives, key, "commercial");
      if (c.status !== "ready_for_approval")
        throw new ApiError("conflict", "Only a rendered commercial can be sent back.");
      return Object.assign(c, { status: "rejected" as const, rejectionReason: reason, updatedAt: now() });
    },
    duplicate: ({ id: key }, _, t) => {
      const c = find(t.creatives, key, "commercial");
      return upsert(t.creatives, {
        ...structuredClone(c),
        id: id("crv"),
        name: `${c.name.slice(0, 70)} (copy)`,
        status: c.origin === "upload" ? ("ready_for_approval" as const) : ("draft" as const),
        platformReview: "not_submitted" as const,
        revision: 1,
        updatedAt: now(),
      });
    },
  },
  storm: {
    get: (_, __, t) => stormState(t),
    saveTrigger: ({ consentToAutomatic, ...input }, _, t) => {
      const creative = find(t.creatives, input.creativeId, "commercial");
      if (creative.status !== "approved" || creative.platformReview !== "approved")
        throw new ApiError("conflict", "Choose a commercial that you and our team have approved.");
      return upsert(t.storm.triggers, {
        ...input,
        id: input.id ?? id("trg"),
        automaticConsentAt: input.activation === "automatic" && consentToAutomatic ? now() : null,
      });
    },
    deleteTrigger: ({ id: key }, _, t) => (
      (t.storm.triggers = t.storm.triggers.filter((x) => x.id !== key)),
      ok
    ),
    decideMatch: ({ id: key, approve }, s, t) => {
      const m = find(t.storm.matches, key, "storm match");
      if (m.status !== "awaiting_approval") throw new ApiError("conflict", "This was already decided.");
      if (!approve) return Object.assign(m, { status: "declined" as const });
      if (t.storm.paused || s.admin.automationHalted)
        throw new ApiError("conflict", "StormWatch is paused. Resume it before approving.");
      const trigger = find(t.storm.triggers, m.triggerId, "trigger");
      const b = requireBusiness(t);
      const campaign: Campaign = {
        id: id("cmp"),
        name: `StormWatch: ${m.event.title}`,
        objective: "storm_response",
        status: "submitted_to_provider",
        providerId: providers[0]!.id,
        providerConfirmation: null,
        reviewNote: null,
        services: b.services.slice(0, 2),
        offer: "",
        callToAction: "Call for an inspection",
        landingPage: b.website,
        trackingPhone: "(972) 555-0195",
        include: m.event.areas,
        exclude: [],
        audienceIds: [],
        creativeId: trigger.creativeId,
        budgetType: "total",
        mediaBudgetCents: m.proposedBudgetCents,
        startDate: today(),
        endDate: addDays(today(), trigger.durationDays),
        dayparts: [],
        source: "stormwatch",
        createdAt: now(),
        metrics: emptyCampaignMetrics(),
        pacing: null,
      };
      t.campaigns.unshift(campaign);
      s.timers[campaign.id] = Date.now();
      audit(s, "Approved storm activation", m.triggerName);
      return Object.assign(m, { status: "approved" as const, campaignId: campaign.id });
    },
    setPaused: ({ paused }, s, t) => {
      t.storm.paused = paused;
      t.storm.pausedAt = paused ? now() : null;
      if (paused)
        for (const c of t.campaigns)
          if (c.source === "stormwatch" && c.status === "live" && c.providerConfirmation) {
            c.status = "paused";
            c.providerConfirmation = { ...c.providerConfirmation, status: "paused", confirmedAt: now() };
          }
      audit(s, paused ? "Paused StormWatch" : "Resumed StormWatch", t.business?.businessName ?? "");
      return stormState(t);
    },
  },
  leads: {
    list: (_, __, t) => t.leads,
    update: ({ id: key, ...patch }, _, t) => {
      const l = find(t.leads, key, "lead");
      const log = (kind: "status" | "appointment", body: string) =>
        l.activity.unshift({
          id: id("act"),
          kind,
          body,
          at: now(),
          callDurationSec: null,
          callOutcome: null,
        });
      if (patch.status && patch.status !== l.status)
        log("status", `Status changed from ${l.status} to ${patch.status}.`);
      if (patch.appointmentAt && patch.appointmentAt !== l.appointmentAt)
        log("appointment", "Appointment scheduled.");
      for (const [k, v] of Object.entries(patch)) if (v !== undefined) Object.assign(l, { [k]: v });
      if (l.status !== "won") l.revenueCents = null;
      if (l.status !== "lost") l.lostReason = null;
      return l;
    },
    addNote: ({ id: key, body }, _, t) => {
      const l = find(t.leads, key, "lead");
      l.activity.unshift({
        id: id("act"),
        kind: "note",
        body,
        at: now(),
        callDurationSec: null,
        callOutcome: null,
      });
      return l;
    },
  },
  billing: {
    get: (_, __, t) => billing(t),
    changePlan: ({ planId }, _, t) => {
      find(t.billing.plans, planId, "plan");
      Object.assign(t.billing.subscription, { planId, cancelAtPeriodEnd: false });
      return billing(t);
    },
    setCancellation: ({ cancel }, _, t) => ((t.billing.subscription.cancelAtPeriodEnd = cancel), billing(t)),
    updateLimits: (limits, _, t) => ((t.billing.limits = limits), billing(t)),
    addPaymentMethod: (_, __, t) => {
      t.billing.paymentMethods.push({
        id: id("pm"),
        brand: "Demo card",
        last4: String(1000 + Math.floor(Math.random() * 9000)),
        expMonth: 12,
        expYear: new Date().getFullYear() + 3,
        isDefault: !t.billing.paymentMethods.length,
      });
      return { hostedUrl: null };
    },
    setDefaultMethod: ({ id: key }, _, t) => {
      find(t.billing.paymentMethods, key, "card");
      for (const p of t.billing.paymentMethods) p.isDefault = p.id === key;
      return billing(t);
    },
    removeMethod: ({ id: key }, _, t) => {
      if (find(t.billing.paymentMethods, key, "card").isDefault)
        throw new ApiError("conflict", "Choose another default card before removing this one.");
      t.billing.paymentMethods = t.billing.paymentMethods.filter((p) => p.id !== key);
      return billing(t);
    },
  },
  admin: {
    overview: (_, s) => {
      const tenants = [s.demo, s.fresh].filter((t): t is Tenant => Boolean(t));
      const name = (t: Tenant) => t.business?.businessName ?? "New customer";
      return {
        customers: s.admin.customers,
        campaignReviews: [
          ...tenants.flatMap((t) =>
            t.campaigns
              .filter((c) => c.status === "in_review")
              .map((campaign) => ({
                id: campaign.id,
                customerName: name(t),
                submittedAt: campaign.createdAt,
                campaign,
              })),
          ),
          ...s.admin.otherReviews,
        ].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)),
        creativeReviews: [
          ...tenants.flatMap((t) =>
            t.creatives
              .filter((c) => c.platformReview === "pending")
              .map((creative) => ({
                id: creative.id,
                customerName: name(t),
                submittedAt: creative.updatedAt,
                creative,
              })),
          ),
          ...s.admin.otherCreatives,
        ],
        providers: providers.map((provider, i) => ({
          provider,
          lastSyncAt: new Date(Date.now() - (i + 1) * 47 * 60_000).toISOString(),
          latencyMs: [212, 384][i] ?? null,
          errorRatePercent: [0.2, 1.4][i] ?? null,
          message: i ? "Reports arrive about 6 hours late." : "Operating normally.",
        })),
        reconciliation: s.admin.reconciliation,
        revenue: s.admin.revenue,
        jobs: s.admin.jobs,
        weather: s.admin.weather,
        automationHalted: s.admin.automationHalted,
        tickets: s.admin.tickets,
        audit: s.admin.audit,
        flags: s.admin.flags,
      };
    },
    decideCampaign: ({ id: key, decision, note }, s) => {
      const own = [s.demo, s.fresh].flatMap((t) => t?.campaigns ?? []).find((c) => c.id === key);
      const other = s.admin.otherReviews.find((r) => r.id === key);
      const target = own ?? other?.campaign;
      if (!target) throw missing("campaign");
      target.status =
        decision === "approve"
          ? "submitted_to_provider"
          : decision === "reject"
            ? "rejected"
            : "changes_requested";
      target.reviewNote = decision === "approve" ? null : note;
      s.timers[key] = Date.now();
      s.admin.otherReviews = s.admin.otherReviews.filter((r) => r.id !== key);
      audit(
        s,
        { approve: "Approved campaign", reject: "Rejected campaign", request_changes: "Requested changes" }[
          decision
        ],
        target.name,
      );
      return ok;
    },
    decideCreative: ({ id: key, decision, note }, s) => {
      const target =
        [s.demo, s.fresh].flatMap((t) => t?.creatives ?? []).find((c) => c.id === key) ??
        s.admin.otherCreatives.find((r) => r.id === key)?.creative;
      if (!target) throw missing("commercial");
      if (decision === "approve") target.platformReview = "approved";
      else Object.assign(target, { platformReview: "rejected", status: "rejected", rejectionReason: note });
      s.admin.otherCreatives = s.admin.otherCreatives.filter((r) => r.id !== key);
      audit(
        s,
        {
          approve: "Approved commercial",
          reject: "Rejected commercial",
          request_changes: "Requested commercial changes",
        }[decision],
        target.name,
      );
      return ok;
    },
    setCustomerStatus: ({ id: key, status }, s) => {
      const c = find(s.admin.customers, key, "customer");
      c.status = status;
      audit(s, status === "suspended" ? "Suspended customer" : "Reactivated customer", c.businessName);
      return ok;
    },
    resolveReconciliation: ({ id: key, note }, s) => {
      const r = find(s.admin.reconciliation, key, "entry");
      r.status = "resolved";
      audit(s, "Resolved variance", `${r.providerName}, ${r.month}: ${note}`);
      return ok;
    },
    retryJob: ({ id: key }, s) => {
      const j = find(s.admin.jobs, key, "job");
      Object.assign(j, { status: "resolved", attempts: j.attempts + 1 });
      audit(s, "Retried job", j.type);
      return ok;
    },
    haltAutomation: ({ halted }, s) => {
      s.admin.automationHalted = halted;
      audit(s, halted ? "Halted all weather automation" : "Resumed weather automation", "All customers");
      return ok;
    },
    replyTicket: ({ id: key, body, resolve }, s) => {
      const t = find(s.admin.tickets, key, "request");
      t.replies.push({ from: "Support", body, at: now() });
      t.status = resolve ? "resolved" : "waiting";
      audit(s, "Replied to support request", t.subject);
      return ok;
    },
    setFlag: ({ key, enabled }, s) => {
      const f = s.admin.flags.find((x) => x.key === key);
      if (!f) throw missing("flag");
      f.enabled = enabled;
      audit(s, enabled ? "Enabled flag" : "Disabled flag", key);
      return ok;
    },
  },
  support: {
    create: ({ subject, message }, s, t) => {
      const ticket = {
        id: id("tkt"),
        customerName: t.business?.businessName ?? "New customer",
        subject,
        message,
        priority: "normal" as const,
        status: "open" as const,
        replies: [],
        createdAt: now(),
      };
      s.admin.tickets.unshift(ticket);
      return { id: ticket.id, createdAt: ticket.createdAt };
    },
  },
};

function requireBusiness(t: Tenant): BusinessProfile {
  if (!t.business) throw new ApiError("conflict", "Finish setting up your business first.");
  return t.business;
}
const withLogo = (b: BusinessProfile, t: Tenant): BusinessProfile => ({
  ...b,
  logoUrl: t.assets.find((a) => a.id === b.logoAssetId)?.url ?? null,
});
const stormState = (t: Tenant) => ({
  ...t.storm,
  spentThisMonthCents: 0,
  events: seedWeather(),
  historyAvailable: true,
  feedUpdatedAt: new Date(Date.now() - 4 * 60_000).toISOString(),
});
function billing(t: Tenant) {
  const mediaCents = monthToDateMedia(t);
  const plan = find(t.billing.plans, t.billing.subscription.planId, "plan");
  t.billing.monthToDate = {
    mediaCents,
    platformFeeCents: Math.round((mediaCents * plan.platformFeePercent) / 100),
    productionCents: 0,
    subscriptionCents: t.billing.subscription.status === "trialing" ? 0 : plan.monthlyCents,
  };
  t.billing.asOf = now();
  return t.billing;
}

const latency = process.env.NODE_ENV === "test" ? 0 : 180;

export const mockTransport: Transport = async ({ group, name, endpoint, input }) => {
  const s = await load();
  if (latency) await new Promise((r) => setTimeout(r, latency));
  // Lets a person or test see error states: sessionStorage.setItem("ctv:fail", "leads.list")
  if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("ctv:fail") === `${group}.${name}`)
    throw new ApiError("unavailable", "This is a simulated outage. Try again in a moment.");
  if (endpoint.auth !== "public" && !s.session)
    throw new ApiError("unauthenticated", "Your session ended. Please log in again.");
  if (endpoint.auth === "admin" && s.session?.memberships[0]?.role !== "platform_admin")
    throw new ApiError("forbidden", "This area is for ContractorTV staff.");
  tick(s);
  const tenant = (s.tenantKey === "fresh" && s.fresh) || s.demo;
  const group_ = handlers[group as keyof Handlers] as unknown as Record<
    string,
    (i: unknown, s: MockState, t: Tenant) => unknown
  >;
  const result = structuredClone(await group_[name]!(input, s, tenant));
  if (endpoint.method !== "GET")
    await idbSet(KEY, s).catch(() => console.warn("Demo changes could not be saved in this browser."));
  return result;
};

/** Photos are shrunk and stored; videos stay in memory for this tab only. */
export async function storeMockUpload(assetId: string, file: File): Promise<void> {
  const s = await load();
  const asset = [s.demo, s.fresh].flatMap((t) => t?.assets ?? []).find((a) => a.id === assetId);
  if (!asset) throw missing("file");
  if (asset.kind === "video") {
    asset.url = URL.createObjectURL(file);
    return;
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return;
  const scale = Math.min(1, (asset.kind === "logo" ? 480 : 1280) / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  asset.url = canvas.toDataURL(asset.kind === "logo" ? "image/png" : "image/jpeg", 0.82);
}
