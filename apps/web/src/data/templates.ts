import type { Backdrop, Creative, CreativeTemplate, Industry, Scene } from "@ctv/contracts";

/** [label, backdrop, headline, subline, voiceover]. "{business}" is filled when a commercial is created. */
type Row = [string, Backdrop, string, string, string];
interface Script {
  industry: Industry;
  name: string;
  description: string;
  long: [Row, Row, Row, Row];
  short: [Row, Row];
}
const close: Record<"long" | "short", Row> = {
  long: [
    "Call to action",
    "brand",
    "{business}",
    "Call or scan to book your visit.",
    "Call the number on your screen, or scan the code to get started. {business}.",
  ],
  short: [
    "Call to action",
    "brand",
    "{business}",
    "Call or scan today.",
    "Call or scan the code today. {business}.",
  ],
};

const scripts: Script[] = [
  {
    industry: "roofing",
    name: "The roof over everything",
    description: "Calm and confident. Ends on a free inspection.",
    long: [
      [
        "Opening",
        "home_day",
        "Everything you love is under it.",
        "",
        "Every birthday, every homework night, every Sunday dinner happens under one roof.",
      ],
      [
        "Problem",
        "home_storm",
        "Time and weather take a toll.",
        "",
        "But years of sun, wind and rain wear a roof down quietly.",
      ],
      [
        "Work",
        "roofline",
        "Know where your roof stands.",
        "Clear photos. Plain answers.",
        "Our crew inspects it, shows you photos, and explains your options in plain English.",
      ],
      [
        "Trust",
        "work_van",
        "Local crews. Clean job sites.",
        "",
        "We respect your home, clean up every day, and stand behind our work.",
      ],
    ],
    short: [
      [
        "Opening",
        "roofline",
        "When did someone last check your roof?",
        "",
        "When did someone last look at your roof? We make it easy.",
      ],
      [
        "Offer",
        "work_van",
        "Inspection. Photos. Plain answers.",
        "",
        "Get an inspection, clear photos and honest options.",
      ],
    ],
  },
  {
    industry: "hvac",
    name: "Comfort on the worst day",
    description: "Leads with a system failing at the worst time.",
    long: [
      [
        "Opening",
        "home_day",
        "It always quits on the worst day.",
        "",
        "It is the hottest day of the year. And your air conditioner just went quiet.",
      ],
      [
        "Problem",
        "interior_day",
        "Every room, uncomfortable.",
        "",
        "The house is heating up, and everyone is looking at you.",
      ],
      [
        "Work",
        "work_van",
        "A technician who explains it.",
        "Upfront prices before work begins.",
        "Our technicians find the problem and give you a clear price before any work begins.",
      ],
      [
        "Trust",
        "interior_night",
        "Sleep comfortably tonight.",
        "",
        "So your family can get back to normal, and get a good night of sleep.",
      ],
    ],
    short: [
      [
        "Opening",
        "interior_day",
        "AC acting up?",
        "",
        "Strange noise? Warm air? Do not wait for it to quit.",
      ],
      [
        "Offer",
        "work_van",
        "Clear prices before we start.",
        "",
        "We diagnose it and give you a clear price first.",
      ],
    ],
  },
  {
    industry: "plumbing",
    name: "Water where it belongs",
    description: "Quick relief for a stressful problem.",
    long: [
      [
        "Opening",
        "interior_night",
        "2:14 AM.",
        "",
        "It starts with a drip. Then a puddle. Then you are looking for towels.",
      ],
      [
        "Problem",
        "interior_day",
        "Small leaks do not stay small.",
        "",
        "Water does not wait, and small leaks have a way of growing.",
      ],
      [
        "Work",
        "work_van",
        "Real plumbers. Clear prices.",
        "",
        "Our licensed plumbers show up ready, find the source, and fix it right.",
      ],
      [
        "Trust",
        "home_day",
        "Your home, back to normal.",
        "",
        "We cover our shoes, protect your floors, and leave the place clean.",
      ],
    ],
    short: [
      ["Opening", "interior_night", "Hear that drip?", "", "That drip is not going away on its own."],
      [
        "Offer",
        "work_van",
        "Find it. Fix it. Clean up.",
        "",
        "Our plumbers find it, fix it, and clean up after.",
      ],
    ],
  },
  {
    industry: "electrical",
    name: "Power you can trust",
    description: "Safety first, without scare tactics.",
    long: [
      [
        "Opening",
        "interior_night",
        "Lights flicker for a reason.",
        "",
        "Lights that flicker. Breakers that trip. Your home is trying to tell you something.",
      ],
      [
        "Problem",
        "home_day",
        "Homes need more power today.",
        "",
        "Many homes were wired long before electric cars and home offices.",
      ],
      [
        "Work",
        "work_van",
        "Licensed electricians.",
        "",
        "Our licensed electricians check your panel, explain what they find, and do it to code.",
      ],
      [
        "Trust",
        "interior_day",
        "Safe. Tidy. Done right.",
        "",
        "From one outlet to a full panel upgrade, we treat your home like ours.",
      ],
    ],
    short: [
      [
        "Opening",
        "interior_night",
        "Breakers keep tripping?",
        "",
        "Flickering lights? Breakers that trip? Get it checked.",
      ],
      [
        "Offer",
        "work_van",
        "Licensed. Tidy. To code.",
        "",
        "Licensed electricians, clear answers, and work done to code.",
      ],
    ],
  },
  {
    industry: "remodeling",
    name: "The room you keep talking about",
    description: "Warm and aspirational, for kitchens and baths.",
    long: [
      [
        "Opening",
        "interior_day",
        "You have talked about it for years.",
        "",
        "You know the one. The room you keep saying you will fix someday.",
      ],
      [
        "Problem",
        "interior_night",
        "Good plans get stuck.",
        "",
        "Then come the questions about cost, timing, and who to trust.",
      ],
      [
        "Work",
        "work_van",
        "One team, start to finish.",
        "Design, schedule and price in writing.",
        "We handle design, permits and building, with the price and schedule in writing.",
      ],
      [
        "Trust",
        "home_day",
        "Fall in love with home again.",
        "",
        "So you can stop pinning photos, and start enjoying the home you have.",
      ],
    ],
    short: [
      [
        "Opening",
        "interior_day",
        "Make someday this year.",
        "",
        "That kitchen you keep talking about? Let us make it real.",
      ],
      [
        "Offer",
        "home_day",
        "Price and schedule in writing.",
        "",
        "One team, one plan, with everything in writing.",
      ],
    ],
  },
  {
    industry: "landscaping",
    name: "Bring back the backyard",
    description: "Bright and friendly for spring and summer.",
    long: [
      [
        "Opening",
        "yard",
        "Remember when you used the yard?",
        "",
        "Remember summer evenings outside? Kids running, dinner on the patio?",
      ],
      [
        "Problem",
        "home_day",
        "Weekends are too short for yard work.",
        "",
        "These days the yard feels like one more job on the list.",
      ],
      [
        "Work",
        "work_van",
        "Design. Plant. Maintain.",
        "",
        "We design it, plant it and keep it healthy, season after season.",
      ],
      ["Trust", "yard", "Your weekend is back.", "", "So the hardest thing you do outside is pick a chair."],
    ],
    short: [
      [
        "Opening",
        "yard",
        "Take your weekends back.",
        "",
        "Your yard should be a place to relax, not another chore.",
      ],
      [
        "Offer",
        "work_van",
        "Design. Plant. Maintain.",
        "",
        "We design it, plant it, and keep it looking great.",
      ],
    ],
  },
  {
    industry: "restoration",
    name: "After the worst happens",
    description: "Steady and respectful. No fear, no promises about insurance.",
    long: [
      [
        "Opening",
        "home_storm",
        "Some days change everything.",
        "",
        "Water. Fire. A storm in the night. Some days stop you in your tracks.",
      ],
      [
        "Problem",
        "interior_night",
        "You should not face it alone.",
        "",
        "The first few hours matter, and it is hard to know where to begin.",
      ],
      [
        "Work",
        "work_van",
        "A crew with a plan.",
        "",
        "Our crew arrives ready to stop the damage, dry it out, and document everything.",
      ],
      [
        "Trust",
        "home_day",
        "Back to being home.",
        "",
        "Then we rebuild, one careful step at a time, until it feels like home.",
      ],
    ],
    short: [
      [
        "Opening",
        "home_storm",
        "Water or fire damage?",
        "",
        "When water or fire hits your home, the first hours matter.",
      ],
      [
        "Offer",
        "work_van",
        "Stop it. Dry it. Restore it.",
        "",
        "Our crew stops the damage, dries it out, and rebuilds.",
      ],
    ],
  },
];

function scene(
  [label, backdrop, headline, subline, voiceover]: Row,
  i: number,
  durationSec: number,
  last: boolean,
): Scene {
  return {
    id: `s${i + 1}`,
    label,
    backdrop,
    headline,
    subline,
    voiceover,
    durationSec,
    assetId: null,
    textPosition: last ? "center" : "bottom",
    showLogo: last || i === 0,
    showPhone: last,
    showQr: last,
  };
}
const build = (rows: Row[], sec: number) => rows.map((r, i) => scene(r, i, sec, i === rows.length - 1));

export const templates: CreativeTemplate[] = scripts.map((s) => ({
  id: `tpl_${s.industry}`,
  name: s.name,
  industry: s.industry,
  description: s.description,
  durations: [15, 30],
  scenes: { s15: build([...s.short, close.short], 5), s30: build([...s.long, close.long], 6) },
}));

/** Industries without their own set borrow the closest one. */
export function templateFor(industry: Industry): CreativeTemplate {
  const nearest: Partial<Record<Industry, Industry>> = { solar: "electrical", pest_control: "landscaping" };
  const key = nearest[industry] ?? industry;
  return templates.find((t) => t.industry === key) ?? templates.find((t) => t.industry === "remodeling")!;
}

export function fillScenes(
  scenes: Scene[],
  c: Pick<Creative, "businessName" | "offer">,
  idPrefix: string,
): Scene[] {
  const fill = (t: string, max: number) => t.replaceAll("{business}", c.businessName).slice(0, max);
  return scenes.map((s, i) => ({
    ...s,
    id: `${idPrefix}_${i + 1}`,
    headline: fill(s.headline, 60),
    subline: s.showPhone && c.offer ? c.offer.slice(0, 90) : fill(s.subline, 90),
    voiceover: fill(s.voiceover, 400),
  }));
}
