import type { Plan } from "@ctv/contracts";

/** Proposed pricing. Shown on the public site and used by the mock backend. The real backend owns the billed amounts. */
export const plans: Plan[] = [
  {
    id: "plan_starter",
    name: "Starter",
    monthlyCents: 14_900,
    platformFeePercent: 18,
    includedCommercials: 1,
    stormWatch: false,
    features: ["1 AI commercial a month", "ZIP, city and county targeting", "Lead inbox and call tracking"],
  },
  {
    id: "plan_growth",
    name: "Growth",
    monthlyCents: 34_900,
    platformFeePercent: 15,
    includedCommercials: 4,
    stormWatch: true,
    features: [
      "4 AI commercials a month",
      "Radius targeting and exclusions",
      "StormWatch weather triggers",
      "5 team members",
    ],
  },
  {
    id: "plan_pro",
    name: "Pro",
    monthlyCents: 79_900,
    platformFeePercent: 12,
    includedCommercials: 12,
    stormWatch: true,
    features: [
      "12 AI commercials a month",
      "Multiple locations",
      "Priority creative review",
      "15 team members",
    ],
  },
];

/** What a month costs, for the public price calculator only. Campaign quotes always come from the API. */
export function monthlyCost(plan: Plan, mediaCents: number) {
  const feeCents = Math.round((mediaCents * plan.platformFeePercent) / 100);
  const totalCents = mediaCents + plan.monthlyCents + feeCents;
  return { feeCents, totalCents, mediaShare: totalCents ? mediaCents / totalCents : 0 };
}
