import type {
  AdProvider,
  Asset,
  Audience,
  BillingOverview,
  BusinessProfile,
  Campaign,
  CampaignDraft,
  Creative,
  FailedJob,
  AdminCustomer,
  AuditEntry,
  FeatureFlag,
  Lead,
  LeadStatus,
  Metric,
  MusicOption,
  OnboardingDraft,
  Reconciliation,
  RevenueMonth,
  StormTrigger,
  SupportTicket,
  TeamMember,
  Territory,
  TriggerMatch,
  VoiceOption,
  WeatherActivation,
  WeatherEvent,
} from "@ctv/contracts";
import { plans } from "@/data/plans";
import { addDays, monthBounds, monthsAgo, today } from "@/lib/dates";
import { location, zipsIn } from "./geo";
import { fillScenes, templateFor } from "@/data/templates";

/** Everything in this file is invented for demonstration. */

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}
/** Stable pseudo-random number in [0, 1) for a key. */
export function rand(key: string): number {
  let t = hash(key) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(list: readonly T[], key: string): T => list[Math.floor(rand(key) * list.length)]!;
const at = (hoursFromNow: number) => new Date(Date.now() + hoursFromNow * 3_600_000).toISOString();
const day = (offset: number) => addDays(today(), offset);

export const providers: AdProvider[] = [
  {
    id: "prv_exchange",
    name: "Demo CTV Exchange",
    description: "Broadest targeting. Sells across many streaming channels.",
    status: "operational",
    capabilities: {
      targeting: ["zip", "city", "county", "radius"],
      exclusions: true,
      dayparting: true,
      audiences: true,
      maxRadiusMiles: 50,
      creativeDurations: [15, 30],
      minimumMonthlyMediaCents: 100_000,
      reviewBusinessDays: 2,
    },
  },
  {
    id: "prv_direct",
    name: "Demo Streaming Direct",
    description: "Lower minimum. Targets whole cities and counties only.",
    status: "operational",
    capabilities: {
      targeting: ["city", "county"],
      exclusions: false,
      dayparting: false,
      audiences: false,
      maxRadiusMiles: null,
      creativeDurations: [30],
      minimumMonthlyMediaCents: 50_000,
      reviewBusinessDays: 3,
    },
  },
];

const reach = (value: number | null, note?: string): Metric => ({
  value,
  provenance: value === null ? "unavailable" : "estimated",
  source: "Demo CTV Exchange audience tool",
  previous: null,
  asOf: null,
  note,
});
export const audiences: Audience[] = [
  {
    id: "aud_homeowners",
    providerId: "prv_exchange",
    name: "Likely homeowners",
    description: "Households predicted to own their home.",
    dataSource: "Demo third-party household data",
    availability: "available",
    estimatedReach: reach(612_000),
    cpmSurchargeCents: 250,
    restrictions: ["Prediction, not a property record. Some renters will be included."],
  },
  {
    id: "aud_improvement",
    providerId: "prv_exchange",
    name: "Home improvement interest",
    description: "Households that watch or browse home improvement content.",
    dataSource: "Demo viewing and browsing signals",
    availability: "available",
    estimatedReach: reach(388_000),
    cpmSurchargeCents: 200,
    restrictions: [],
  },
  {
    id: "aud_older_homes",
    providerId: "prv_exchange",
    name: "Homes built before 2005",
    description: "Areas where most homes are 20 years old or more.",
    dataSource: "Demo property data, area level",
    availability: "limited",
    estimatedReach: reach(241_000),
    cpmSurchargeCents: 350,
    restrictions: [
      "Applied by neighborhood, not by individual home.",
      "Needs at least 100,000 households in your target area.",
    ],
  },
  {
    id: "aud_movers",
    providerId: "prv_exchange",
    name: "Recent movers",
    description: "Households that moved in the last six months.",
    dataSource: "Not connected",
    availability: "unavailable",
    estimatedReach: reach(null, "The provider has not approved this audience for our account."),
    cpmSurchargeCents: 0,
    restrictions: ["Waiting on provider approval."],
  },
];

export const voices: VoiceOption[] = [
  { id: "voc_dana", name: "Dana", description: "Warm and steady", pitch: 1.05, rate: 0.98 },
  { id: "voc_marcus", name: "Marcus", description: "Deep and confident", pitch: 0.8, rate: 0.95 },
  { id: "voc_ellie", name: "Ellie", description: "Bright and friendly", pitch: 1.25, rate: 1.04 },
];
export const music: MusicOption[] = [
  { id: "mus_none", name: "No music", mood: "Voice only", license: "Not needed" },
  {
    id: "mus_porch",
    name: "Front Porch",
    mood: "Warm and unhurried",
    license: "Demo tone. Broadcast license needed",
  },
  {
    id: "mus_daybreak",
    name: "Daybreak",
    mood: "Hopeful and building",
    license: "Demo tone. Broadcast license needed",
  },
  {
    id: "mus_steady",
    name: "Steady Hands",
    mood: "Serious and grounded",
    license: "Demo tone. Broadcast license needed",
  },
];

export const demoBusiness: BusinessProfile = {
  businessName: "Ridgeline Roofing",
  industry: "roofing",
  website: "https://ridgeline-roofing.example.com",
  phone: "(972) 555-0142",
  address: { street: "1200 Demo Parkway", city: "Plano", state: "TX", zip: "75074" },
  contactName: "Jordan Avery",
  contactEmail: "jordan@ridgeline-roofing.example.com",
  licenseNumber: "",
  logoAssetId: null,
  logoUrl: null,
  brandColors: { primary: "#12355B", secondary: "#F2A541" },
  services: ["Roof replacement", "Roof repair", "Roof inspection", "Gutters"],
  serviceAreas: [location("county:48085"), location("county:48113")],
  averageJobValueCents: 1_450_000,
  monthlyBudgetCents: 550_000,
  objectives: ["lead_generation", "phone_calls"],
};

export function makeCreative(
  b: BusinessProfile,
  over: Partial<Creative> & Pick<Creative, "id" | "name">,
): Creative {
  const durationSec = over.durationSec ?? 30;
  const base: Creative = {
    origin: "template",
    industry: b.industry,
    objective: "lead_generation",
    durationSec,
    businessName: b.businessName,
    phone: b.phone,
    qrUrl: b.website,
    offer: "",
    brandColors: b.brandColors,
    logoAssetId: b.logoAssetId,
    voiceId: "voc_dana",
    musicId: "mus_porch",
    scenes: [],
    videoAssetId: null,
    status: "draft",
    renderProgress: null,
    masterUrl: null,
    rejectionReason: null,
    platformReview: "not_submitted",
    revision: 1,
    updatedAt: at(-24),
    ...over,
  };
  if (!base.scenes.length && base.origin !== "upload") {
    const t = templateFor(base.industry);
    base.scenes = fillScenes(durationSec === 15 ? t.scenes.s15 : t.scenes.s30, base, base.id);
  }
  return base;
}

const noMetric = (source: string, note: string): Metric => ({
  value: null,
  provenance: "unavailable",
  source,
  previous: null,
  asOf: null,
  note,
});
export const emptyCampaignMetrics = (
  note = "Available after the campaign starts delivering.",
): Campaign["metrics"] => ({
  mediaSpend: noMetric("Provider delivery report", note),
  impressions: noMetric("Provider delivery report", note),
  completionRate: noMetric("Provider delivery report", note),
  leads: noMetric("Lead inbox", note),
  costPerLead: noMetric("Calculated", note),
});

function seedCampaigns(b: BusinessProfile): Campaign[] {
  const base = (
    over: Partial<Campaign> & Pick<Campaign, "id" | "name" | "status" | "creativeId">,
  ): Campaign => ({
    objective: "lead_generation",
    providerId: "prv_exchange",
    providerConfirmation: null,
    reviewNote: null,
    services: ["Roof replacement"],
    offer: "Free roof inspection",
    callToAction: "Call for a free inspection",
    landingPage: b.website,
    trackingPhone: "(972) 555-0171",
    include: [location("county:48085")],
    exclude: [],
    audienceIds: ["aud_homeowners"],
    budgetType: "monthly",
    mediaBudgetCents: 360_000,
    startDate: day(-75),
    endDate: null,
    dayparts: [],
    source: "manual",
    createdAt: at(-24 * 80),
    metrics: emptyCampaignMetrics(),
    pacing: null,
    ...over,
  });
  const confirm = (n: number, status: "delivering" | "scheduled" | "ended", hoursAgo: number) => ({
    providerId: "prv_exchange",
    externalCampaignId: `DEMO-${n}`,
    status,
    confirmedAt: at(-hoursAgo),
  });
  return [
    base({
      id: "cmp_north",
      name: "Roof replacement, Collin County",
      status: "live",
      creativeId: "crv_roof30",
      providerConfirmation: confirm(20418, "delivering", 3),
    }),
    base({
      id: "cmp_dallas",
      name: "Inspections, North Dallas",
      status: "live",
      objective: "phone_calls",
      creativeId: "crv_check15",
      services: ["Roof inspection", "Roof repair"],
      trackingPhone: "(214) 555-0186",
      include: [
        {
          id: "radius:north-dallas",
          type: "radius",
          radiusMiles: 9,
          name: "North Dallas",
          detail: "Texas",
          center: [-96.8, 32.93],
          estimatedHouseholds: 0,
        },
      ],
      mediaBudgetCents: 190_000,
      startDate: day(-38),
      createdAt: at(-24 * 44),
      providerConfirmation: confirm(20977, "delivering", 3),
    }),
    base({
      id: "cmp_gutters",
      name: "Gutter season",
      status: "completed",
      objective: "seasonal_promotion",
      creativeId: "crv_check15",
      services: ["Gutters"],
      offer: "$150 off seamless gutters",
      mediaBudgetCents: 220_000,
      startDate: day(-145),
      endDate: day(-52),
      createdAt: at(-24 * 150),
      providerConfirmation: confirm(19102, "ended", 24 * 51),
    }),
    base({
      id: "cmp_finance",
      name: "Financing offer, new year",
      status: "scheduled",
      objective: "seasonal_promotion",
      creativeId: "crv_roof30",
      offer: "12-month financing available",
      startDate: day(9),
      endDate: day(54),
      mediaBudgetCents: 280_000,
      createdAt: at(-24 * 4),
      providerConfirmation: confirm(21544, "scheduled", 26),
    }),
    base({
      id: "cmp_denton",
      name: "Denton County expansion",
      status: "in_review",
      objective: "brand_awareness",
      creativeId: "crv_roof30",
      include: [location("county:48121")],
      startDate: day(14),
      mediaBudgetCents: 250_000,
      createdAt: at(-19),
    }),
    base({
      id: "cmp_arlington",
      name: "Arlington repairs",
      status: "changes_requested",
      creativeId: "crv_check15",
      services: ["Roof repair"],
      include: [location("city:arlington-tx")],
      startDate: day(7),
      mediaBudgetCents: 150_000,
      createdAt: at(-24 * 6),
      reviewNote:
        "The landing page still shows last year's phone number. Update the page, then submit again.",
    }),
  ];
}

const first = [
  "Maria",
  "David",
  "Priya",
  "Tom",
  "Alicia",
  "Kevin",
  "Rosa",
  "Greg",
  "Janelle",
  "Victor",
  "Beth",
  "Omar",
  "Linda",
  "Carlos",
  "Hannah",
  "Pete",
];
const last = [
  "Ortiz",
  "Nguyen",
  "Whitfield",
  "Patel",
  "Brooks",
  "Hale",
  "Castillo",
  "Reyes",
  "Foster",
  "Kim",
  "Sutton",
  "Bauer",
  "Dorsey",
  "Lam",
];
const lostReasons = [
  "Chose another contractor",
  "Outside our service area",
  "Postponed to next year",
  "Could not reach after three tries",
];

function seedLeads(b: BusinessProfile, campaigns: Campaign[]): Lead[] {
  const running = campaigns.filter((c) => c.status === "live" || c.status === "completed");
  return Array.from({ length: 96 }, (_, i): Lead => {
    const k = `lead${i}`;
    // Denser recently, matching when both campaigns are running.
    const ageHours = i < 3 ? 2 + i * 7 : Math.pow(i / 96, 1.25) * 24 * 140 + rand(k) * 20;
    const date = addDays(today(), -Math.floor(ageHours / 24));
    const eligible = running.filter(
      (c) => c.startDate <= date && (!c.endDate || date <= addDays(c.endDate, 7)),
    );
    const roll = rand(`${k}conf`);
    const confidence = !eligible.length
      ? "unknown"
      : roll < 0.5
        ? "verified"
        : roll < 0.72
          ? "likely"
          : roll < 0.88
            ? "possible"
            : "unknown";
    const campaign = confidence === "unknown" ? null : pick(eligible, `${k}c`);
    const zip = location(pick([...zipsIn(campaign?.include ?? b.serviceAreas)], `${k}z`) ?? "zip:75074");
    const channel = rand(`${k}ch`) < 0.68 ? "call" : "form";
    const name = `${pick(first, `${k}f`)} ${pick(last, `${k}l`)}`;
    const s = rand(`${k}s`);
    const status: LeadStatus =
      i < 3
        ? "new"
        : ageHours < 24 * 6
          ? s < 0.4
            ? "new"
            : s < 0.75
              ? "contacted"
              : "qualified"
          : s < 0.14
            ? "contacted"
            : s < 0.3
              ? "qualified"
              : s < 0.42
                ? "booked"
                : s < 0.61
                  ? "won"
                  : "lost";
    const service = campaign ? pick(campaign.services, `${k}sv`) : pick(b.services, `${k}sv`);
    const unit =
      { "Roof replacement": 1_480_000, "Roof repair": 165_000, "Roof inspection": 95_000, Gutters: 210_000 }[
        service
      ] ?? 300_000;
    const estimated =
      status === "new" ? null : Math.round((unit * (0.75 + rand(`${k}v`) * 0.6)) / 5000) * 5000;
    const createdAt = at(-ageHours);
    const missed = channel === "call" && rand(`${k}m`) < 0.18;
    return {
      id: `led_${i}`,
      name,
      phone: `(${pick(["214", "469", "972", "817"], `${k}a`)}) 555-01${String(hash(k) % 100).padStart(2, "0")}`,
      email: channel === "form" ? `${name.toLowerCase().replace(" ", ".")}@example.com` : null,
      city: zip.detail.split(",")[0]!,
      zip: zip.name,
      service,
      channel,
      campaignId: campaign?.id ?? null,
      campaignName: campaign?.name ?? null,
      attribution: {
        confidence,
        reason: {
          verified:
            channel === "call"
              ? "Called the number used only in this commercial."
              : "Scanned the QR code shown in this commercial.",
          likely: "The household was served the ad, then visited your site within 7 days.",
          possible: "The lead is in the target area and arrived while the ad was running.",
          unknown: "No signal connects this lead to a campaign.",
        }[confidence],
      },
      status,
      estimatedValueCents: estimated,
      revenueCents:
        status === "won" && estimated
          ? Math.round((estimated * (0.9 + rand(`${k}r`) * 0.2)) / 100) * 100
          : null,
      appointmentAt: status === "booked" ? at(24 * (1 + (hash(k) % 8)) + 2) : null,
      followUpAt: status === "contacted" || status === "qualified" ? at(24 * ((hash(k) % 6) - 1)) : null,
      lostReason: status === "lost" ? pick(lostReasons, `${k}lr`) : null,
      createdAt,
      activity: [
        channel === "call"
          ? {
              id: `${k}a1`,
              kind: "call",
              body: missed ? "Missed call. No message left." : `Asked about ${service.toLowerCase()}.`,
              at: createdAt,
              callDurationSec: missed ? 0 : 45 + (hash(k) % 420),
              callOutcome: missed ? "missed" : "answered",
            }
          : {
              id: `${k}a1`,
              kind: "form",
              body: `"Looking for a quote on ${service.toLowerCase()}. Mornings are best."`,
              at: createdAt,
              callDurationSec: null,
              callOutcome: null,
            },
      ],
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function seedBilling(fresh: boolean): BillingOverview {
  const month = monthBounds(today());
  const invoices: BillingOverview["invoices"] = fresh
    ? []
    : [1, 2, 3].map((back) => {
        const bounds = monthBounds(monthsAgo(back));
        const media = [548_200, 536_400, 421_900][back - 1]!;
        const lines: BillingOverview["invoices"][number]["lines"] = [
          { kind: "subscription", description: "Growth plan", amountCents: 34_900 },
          { kind: "media", description: "Streaming TV media", amountCents: media },
          {
            kind: "platform_fee",
            description: "Platform fee, 15% of media",
            amountCents: Math.round(media * 0.15),
          },
        ];
        if (back === 2)
          lines.push({ kind: "production", description: "Additional commercial render", amountCents: 9_900 });
        if (back === 3)
          lines.push({ kind: "credit", description: "Credit for under-delivery", amountCents: -12_500 });
        return {
          id: `inv_${back}`,
          number: `DEMO-10${48 - back}`,
          periodStart: bounds.from,
          periodEnd: bounds.to,
          issuedAt: addDays(bounds.to, 1),
          status: "paid",
          lines,
          totalCents: lines.reduce((s, l) => s + l.amountCents, 0),
        };
      });
  return {
    subscription: {
      planId: fresh ? "plan_starter" : "plan_growth",
      status: fresh ? "trialing" : "active",
      renewsAt: fresh ? day(14) : addDays(month.to, 1),
      cancelAtPeriodEnd: false,
    },
    plans,
    paymentMethods: fresh
      ? []
      : [
          {
            id: "pm_1",
            brand: "Visa",
            last4: "4242",
            expMonth: 8,
            expYear: new Date().getFullYear() + 2,
            isDefault: true,
          },
        ],
    invoices,
    transactions: invoices.flatMap((inv) =>
      inv.lines.map((l, i) => ({
        id: `txn_${inv.id}_${i}`,
        date: inv.issuedAt,
        kind: l.kind,
        description: l.description,
        amountCents: l.amountCents,
        status: "paid" as const,
        invoiceId: inv.id,
      })),
    ),
    limits: { monthlyMediaCapCents: 700_000, alertAtPercent: 80, pauseAtCap: true },
    monthToDate: {
      mediaCents: 0,
      platformFeeCents: 0,
      productionCents: 0,
      subscriptionCents: fresh ? 0 : 34_900,
    },
    asOf: at(-3),
  };
}

export function seedWeather(): WeatherEvent[] {
  const county = (...ids: string[]) => ids.map((id) => location(`county:${id}`));
  const source = "Demo weather feed";
  return [
    {
      id: "wx_1",
      hazard: "hail",
      evidence: "observed_report",
      title: "Hail reported near Frisco",
      description: "A trained spotter reported 1.25 inch hail. No damage survey has been done.",
      areas: county("48085"),
      source,
      startsAt: at(-2.5),
      endsAt: at(3),
      isActive: true,
    },
    {
      id: "wx_2",
      hazard: "severe_thunderstorm",
      evidence: "warning",
      title: "Severe Thunderstorm Warning",
      description: "Gusts to 60 mph and quarter-size hail are possible in the warned area.",
      areas: county("48121", "48085"),
      source,
      startsAt: at(-1),
      endsAt: at(1.5),
      isActive: true,
    },
    {
      id: "wx_3",
      hazard: "flood",
      evidence: "watch",
      title: "Flood Watch",
      description: "Two to three inches of rain may cause flooding in low areas overnight.",
      areas: county("48439"),
      source,
      startsAt: at(-4),
      endsAt: at(14),
      isActive: true,
    },
    {
      id: "wx_4",
      hazard: "freeze",
      evidence: "forecast",
      title: "Freeze expected later this week",
      description: "Overnight lows near 27°F. Exposed pipes may be at risk.",
      areas: county("48113", "48439", "48085", "48121"),
      source,
      startsAt: at(60),
      endsAt: at(84),
      isActive: true,
    },
    {
      id: "wx_5",
      hazard: "high_wind",
      evidence: "observed_report",
      title: "61 mph gust at Fort Worth",
      description: "Measured at an airport station.",
      areas: county("48439"),
      source,
      startsAt: at(-24 * 19),
      endsAt: at(-24 * 19 + 2),
      isActive: false,
    },
    {
      id: "wx_6",
      hazard: "hail",
      evidence: "warning",
      title: "Severe Thunderstorm Warning, large hail",
      description: "The warning expired without a ground report.",
      areas: county("48113"),
      source,
      startsAt: at(-24 * 33),
      endsAt: at(-24 * 33 + 1),
      isActive: false,
    },
    {
      id: "wx_7",
      hazard: "tornado",
      evidence: "watch",
      title: "Tornado Watch",
      description: "No tornado was reported in these counties.",
      areas: county("48121", "48439"),
      source,
      startsAt: at(-24 * 58),
      endsAt: at(-24 * 58 + 6),
      isActive: false,
    },
  ];
}

function seedStorm(events: WeatherEvent[]) {
  const triggers: StormTrigger[] = [
    {
      id: "trg_hail",
      name: "Hail, Collin and Dallas",
      enabled: true,
      hazards: ["hail", "severe_thunderstorm"],
      minimumEvidence: "observed_report",
      areas: [location("county:48085"), location("county:48113")],
      creativeId: "crv_check15",
      dailyBudgetCents: 25_000,
      eventBudgetCapCents: 125_000,
      monthlyBudgetCapCents: 250_000,
      durationDays: 5,
      activation: "manual",
      automaticConsentAt: null,
    },
    {
      id: "trg_wind",
      name: "High wind, Tarrant",
      enabled: false,
      hazards: ["high_wind"],
      minimumEvidence: "warning",
      areas: [location("county:48439")],
      creativeId: "crv_check15",
      dailyBudgetCents: 15_000,
      eventBudgetCapCents: 60_000,
      monthlyBudgetCapCents: 120_000,
      durationDays: 4,
      activation: "manual",
      automaticConsentAt: null,
    },
  ];
  const matches: TriggerMatch[] = [
    {
      id: "mat_1",
      triggerId: "trg_hail",
      triggerName: "Hail, Collin and Dallas",
      event: events[0]!,
      status: "awaiting_approval",
      proposedBudgetCents: 125_000,
      campaignId: null,
      createdAt: at(-2.4),
    },
  ];
  return { triggers, matches };
}

export interface Tenant {
  business: BusinessProfile | null;
  onboarding: OnboardingDraft;
  team: TeamMember[];
  territories: Territory[];
  drafts: CampaignDraft[];
  campaigns: Campaign[];
  assets: Asset[];
  creatives: Creative[];
  storm: { paused: boolean; pausedAt: string | null; triggers: StormTrigger[]; matches: TriggerMatch[] };
  leads: Lead[];
  billing: BillingOverview;
}

export function blankTenant(owner: { fullName: string; email: string }, businessName: string): Tenant {
  return {
    business: null,
    onboarding: {
      step: 0,
      values: { businessName, contactName: owner.fullName, contactEmail: owner.email },
      updatedAt: null,
    },
    team: [{ id: "usr_owner", ...owner, role: "owner", status: "active" }],
    territories: [],
    drafts: [],
    campaigns: [],
    assets: [],
    creatives: [],
    storm: { paused: false, pausedAt: null, triggers: [], matches: [] },
    leads: [],
    billing: seedBilling(true),
  };
}

export function demoTenant(): Tenant {
  const b = demoBusiness;
  const campaigns = seedCampaigns(b);
  return {
    business: b,
    onboarding: { step: 4, values: {}, updatedAt: at(-24 * 160) },
    team: [
      { id: "usr_owner", fullName: b.contactName, email: b.contactEmail, role: "owner", status: "active" },
      {
        id: "usr_2",
        fullName: "Sam Whitaker",
        email: "sam@ridgeline-roofing.example.com",
        role: "manager",
        status: "active",
      },
      {
        id: "usr_3",
        fullName: "Invited teammate",
        email: "office@ridgeline-roofing.example.com",
        role: "viewer",
        status: "invited",
      },
    ],
    territories: [
      {
        id: "ter_core",
        name: "Core service area",
        include: [location("county:48085"), location("county:48113")],
        exclude: [],
      },
      {
        id: "ter_north",
        name: "Plano, Frisco and McKinney",
        include: [location("city:plano-tx"), location("city:frisco-tx"), location("city:mckinney-tx")],
        exclude: [],
      },
    ],
    drafts: [],
    campaigns,
    assets: [],
    creatives: [
      makeCreative(b, {
        id: "crv_roof30",
        name: "The roof over everything",
        offer: "Free roof inspection",
        status: "approved",
        platformReview: "approved",
        updatedAt: at(-24 * 82),
      }),
      makeCreative(b, {
        id: "crv_check15",
        name: "When did you last check?",
        durationSec: 15,
        objective: "phone_calls",
        offer: "Free roof inspection",
        voiceId: "voc_marcus",
        musicId: "mus_steady",
        status: "approved",
        platformReview: "approved",
        updatedAt: at(-24 * 60),
      }),
      makeCreative(b, {
        id: "crv_gutter15",
        name: "Gutter season, spring cut",
        durationSec: 15,
        origin: "ai",
        offer: "$150 off seamless gutters",
        voiceId: "voc_ellie",
        musicId: "mus_daybreak",
        status: "ready_for_approval",
        updatedAt: at(-5),
      }),
    ],
    storm: { paused: false, pausedAt: null, ...seedStorm(seedWeather()) },
    leads: seedLeads(b, campaigns),
    billing: seedBilling(false),
  };
}

export interface AdminState {
  customers: AdminCustomer[];
  otherReviews: { id: string; customerName: string; submittedAt: string; campaign: Campaign }[];
  otherCreatives: { id: string; customerName: string; submittedAt: string; creative: Creative }[];
  reconciliation: Reconciliation[];
  revenue: RevenueMonth[];
  jobs: FailedJob[];
  weather: WeatherActivation[];
  automationHalted: boolean;
  tickets: SupportTicket[];
  audit: AuditEntry[];
  flags: FeatureFlag[];
}

export function seedAdmin(): AdminState {
  const names: [string, AdminCustomer["industry"], string, number, AdminCustomer["status"], string][] = [
    ["Ridgeline Roofing", "roofing", "Plano, TX", 412_600, "active", "Growth"],
    ["Demo Bluebonnet Air", "hvac", "Fort Worth, TX", 638_100, "active", "Pro"],
    ["Demo Copperline Plumbing", "plumbing", "Irving, TX", 148_300, "active", "Starter"],
    ["Demo Northfork Electric", "electrical", "Denton, TX", 205_900, "past_due", "Growth"],
    ["Demo Stillwater Restoration", "restoration", "Arlington, TX", 361_000, "active", "Growth"],
    ["Demo Cedar & Stone", "landscaping", "McKinney, TX", 0, "trialing", "Starter"],
    ["Demo Halden Remodeling", "remodeling", "Dallas, TX", 0, "suspended", "Starter"],
  ];
  const customers = names.map(([businessName, industry, loc, spend, status, planName], i): AdminCustomer => ({
    id: `cus_${i}`,
    businessName,
    industry,
    location: loc,
    ownerEmail: `owner${i}@example.com`,
    planName,
    status,
    mediaSpendMtdCents: spend,
    joinedAt: day(-170 + i * 22),
  }));
  const hvac: BusinessProfile = {
    ...demoBusiness,
    businessName: "Bluebonnet Air",
    industry: "hvac",
    phone: "(817) 555-0119",
    website: "https://bluebonnet-air.example.com",
    brandColors: { primary: "#0B4F6C", secondary: "#FF8552" },
  };
  const hvacCreative = makeCreative(hvac, {
    id: "crv_x1",
    name: "Comfort on the worst day",
    status: "approved",
    platformReview: "pending",
    offer: "$89 tune-up",
  });
  const template = seedCampaigns(demoBusiness)[0]!;
  const month = (back: number) => monthsAgo(back).slice(0, 7);
  return {
    customers,
    otherReviews: [
      {
        id: "cmp_x1",
        customerName: "Demo Bluebonnet Air",
        submittedAt: at(-30),
        campaign: {
          ...template,
          id: "cmp_x1",
          name: "Winter tune-ups, Tarrant",
          status: "in_review",
          objective: "seasonal_promotion",
          services: ["Seasonal tune-up"],
          offer: "$89 tune-up",
          callToAction: "Book your tune-up",
          landingPage: hvac.website,
          trackingPhone: "(817) 555-0133",
          include: [location("county:48439")],
          mediaBudgetCents: 420_000,
          startDate: day(5),
          creativeId: "crv_x1",
          providerConfirmation: null,
        },
      },
    ],
    otherCreatives: [
      { id: "crv_x1", customerName: "Demo Bluebonnet Air", submittedAt: at(-31), creative: hvacCreative },
    ],
    reconciliation: [
      {
        id: "rec_1",
        month: month(0),
        providerName: "Demo CTV Exchange",
        billedToCustomersCents: 1_765_900,
        providerInvoicedCents: 0,
        varianceCents: 0,
        status: "awaiting_invoice",
      },
      {
        id: "rec_2",
        month: month(1),
        providerName: "Demo CTV Exchange",
        billedToCustomersCents: 2_214_300,
        providerInvoicedCents: 2_251_800,
        varianceCents: -37_500,
        status: "variance",
      },
      {
        id: "rec_3",
        month: month(1),
        providerName: "Demo Streaming Direct",
        billedToCustomersCents: 418_000,
        providerInvoicedCents: 418_000,
        varianceCents: 0,
        status: "matched",
      },
      {
        id: "rec_4",
        month: month(2),
        providerName: "Demo CTV Exchange",
        billedToCustomersCents: 1_980_400,
        providerInvoicedCents: 1_980_400,
        varianceCents: 0,
        status: "matched",
      },
    ],
    revenue: [5, 4, 3, 2, 1, 0].map((back, i) => ({
      month: month(back),
      subscriptionCents: 84_500 + i * 21_400,
      platformFeeCents: 118_000 + i * 43_200,
      productionCents: 9_900 * (i % 3),
      costCents: 96_000 + i * 24_800,
    })),
    jobs: [
      {
        id: "job_1",
        type: "creative_render",
        customerName: "Demo Copperline Plumbing",
        error: "Voice track is longer than scene 2 (6.8 seconds in a 5 second scene).",
        attempts: 3,
        status: "failed",
        failedAt: at(-6),
      },
      {
        id: "job_2",
        type: "report_sync",
        customerName: null,
        error: "Provider report for yesterday was not ready.",
        attempts: 2,
        status: "retrying",
        failedAt: at(-1.2),
      },
      {
        id: "job_3",
        type: "provider_submit",
        customerName: "Demo Stillwater Restoration",
        error: "Provider rejected the file: audio peaks above the loudness limit.",
        attempts: 1,
        status: "failed",
        failedAt: at(-28),
      },
    ],
    weather: [
      {
        id: "wa_1",
        customerName: "Ridgeline Roofing",
        triggerName: "Hail, Collin and Dallas",
        eventTitle: "Hail reported near Frisco",
        mode: "manual",
        outcome: "awaiting_approval",
        budgetCents: 125_000,
        at: at(-2.4),
      },
      {
        id: "wa_2",
        customerName: "Demo Stillwater Restoration",
        triggerName: "Flood response",
        eventTitle: "Flood Watch",
        mode: "automatic",
        outcome: "blocked_by_cap",
        budgetCents: 80_000,
        at: at(-3.9),
      },
      {
        id: "wa_3",
        customerName: "Demo Bluebonnet Air",
        triggerName: "Freeze calls",
        eventTitle: "Freeze expected later this week",
        mode: "automatic",
        outcome: "activated",
        budgetCents: 60_000,
        at: at(-9),
      },
    ],
    automationHalted: false,
    tickets: [
      {
        id: "tkt_1",
        customerName: "Demo Northfork Electric",
        subject: "Card was declined",
        message: "We got a new card last week. Where do I update it before the campaign stops?",
        priority: "high",
        status: "open",
        replies: [],
        createdAt: at(-4),
      },
      {
        id: "tkt_2",
        customerName: "Demo Cedar & Stone",
        subject: "Can I use my own drone video?",
        message: "I have drone footage from a job in McKinney. Can it go in the commercial?",
        priority: "normal",
        status: "waiting",
        replies: [
          {
            from: "Support",
            body: "Yes. Upload it in the studio as a project video. MP4 works best.",
            at: at(-20),
          },
        ],
        createdAt: at(-26),
      },
    ],
    audit: [
      {
        id: "aud_1",
        actor: "admin@demo.example.com",
        action: "Approved campaign",
        target: "Financing offer, new year",
        at: at(-30),
      },
      {
        id: "aud_2",
        actor: "system",
        action: "Provider confirmed schedule",
        target: "Financing offer, new year",
        at: at(-26),
      },
      {
        id: "aud_3",
        actor: "admin@demo.example.com",
        action: "Requested changes",
        target: "Arlington repairs",
        at: at(-24 * 5),
      },
      {
        id: "aud_4",
        actor: "admin@demo.example.com",
        action: "Suspended customer",
        target: "Demo Halden Remodeling",
        at: at(-24 * 12),
      },
    ],
    flags: [
      {
        key: "stormwatch_automatic",
        description: "Let customers opt in to automatic StormWatch activation",
        enabled: true,
        audience: "beta",
      },
      {
        key: "ai_script_generation",
        description: "Generate scripts with a language model instead of templates",
        enabled: false,
        audience: "internal",
      },
      {
        key: "agency_accounts",
        description: "Client switcher and agency dashboard",
        enabled: false,
        audience: "internal",
      },
      {
        key: "white_label",
        description: "Custom branding and domains",
        enabled: false,
        audience: "internal",
      },
    ],
  };
}
