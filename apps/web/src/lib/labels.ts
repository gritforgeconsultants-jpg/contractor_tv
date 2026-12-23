import type {
  CampaignObjective,
  CampaignStatus,
  CreativeStatus,
  Daypart,
  Industry,
  Lead,
  LeadStatus,
  Role,
  WeatherEvidence,
  WeatherHazard,
} from "@ctv/contracts";
import type { Tone } from "@ctv/ui";

type Labels<K extends string> = Record<K, string>;
export const options = <K extends string>(labels: Labels<K>) =>
  (Object.entries(labels) as [K, string][]).map(([value, label]) => ({ value, label }));

export const industryLabel: Labels<Industry> = {
  roofing: "Roofing",
  hvac: "HVAC",
  plumbing: "Plumbing",
  electrical: "Electrical",
  general: "General contracting",
  landscaping: "Landscaping",
  restoration: "Restoration",
  solar: "Solar",
  windows_doors: "Windows and doors",
  remodeling: "Remodeling",
  pest_control: "Pest control",
  concrete: "Concrete",
};
export const industryServices: Record<Industry, string[]> = {
  roofing: ["Roof replacement", "Roof repair", "Roof inspection", "Gutters", "Siding", "Skylights"],
  hvac: [
    "AC repair",
    "AC replacement",
    "Heating repair",
    "Furnace replacement",
    "Seasonal tune-up",
    "Indoor air quality",
  ],
  plumbing: [
    "Emergency plumbing",
    "Water heaters",
    "Drain cleaning",
    "Leak repair",
    "Repiping",
    "Sewer lines",
  ],
  electrical: ["Panel upgrades", "EV chargers", "Generators", "Lighting", "Rewiring", "Safety inspection"],
  general: ["Additions", "New construction", "Garages", "Decks", "Structural repair", "Permits and design"],
  landscaping: [
    "Lawn care",
    "Landscape design",
    "Irrigation",
    "Patios and walkways",
    "Tree service",
    "Outdoor lighting",
  ],
  restoration: [
    "Water damage",
    "Fire damage",
    "Mold remediation",
    "Storm cleanup",
    "Board-up",
    "Contents cleaning",
  ],
  solar: ["Solar panels", "Battery storage", "Solar roofing", "System repair", "Energy audit"],
  windows_doors: ["Window replacement", "Entry doors", "Patio doors", "Storm windows", "Glass repair"],
  remodeling: [
    "Kitchen remodeling",
    "Bathroom remodeling",
    "Basement finishing",
    "Whole-home remodel",
    "Flooring",
    "Cabinets",
  ],
  pest_control: [
    "Termite control",
    "Rodent control",
    "Mosquito control",
    "Bed bugs",
    "Quarterly service",
    "Wildlife removal",
  ],
  concrete: ["Driveways", "Patios", "Foundation repair", "Stamped concrete", "Sidewalks", "Leveling"],
};

export const objectiveLabel: Labels<CampaignObjective> = {
  brand_awareness: "Brand awareness",
  phone_calls: "Phone calls",
  website_traffic: "Website traffic",
  lead_generation: "Lead generation",
  seasonal_promotion: "Seasonal promotion",
  storm_response: "Storm response",
};
export const objectiveDescription: Labels<CampaignObjective> = {
  brand_awareness: "Be the name homeowners remember when something breaks.",
  phone_calls: "Get viewers to dial your tracking number.",
  website_traffic: "Send viewers to a page with a QR code or short address.",
  lead_generation: "Collect calls and form requests you can follow up.",
  seasonal_promotion: "Fill the calendar around a season or an offer.",
  storm_response: "Offer inspections and help after severe weather.",
};

export const campaignStatus: Record<CampaignStatus, { label: string; tone: Tone; meaning: string }> = {
  draft: { label: "Draft", tone: "neutral", meaning: "Not submitted yet." },
  in_review: {
    label: "In review",
    tone: "caution",
    meaning: "Our team is checking the commercial and settings.",
  },
  changes_requested: {
    label: "Changes requested",
    tone: "critical",
    meaning: "Something needs to change before this can run.",
  },
  approved: {
    label: "Approved",
    tone: "brand",
    meaning: "Approved by our team. Not yet sent to the provider.",
  },
  submitted_to_provider: {
    label: "Sent to provider",
    tone: "brand",
    meaning: "Waiting for the advertising provider to confirm. Not on air.",
  },
  scheduled: {
    label: "Scheduled",
    tone: "brand",
    meaning: "The provider confirmed the schedule. Not on air yet.",
  },
  live: { label: "Live", tone: "positive", meaning: "The provider confirmed this campaign is delivering." },
  paused: { label: "Paused", tone: "neutral", meaning: "Not delivering. Resume when you are ready." },
  completed: { label: "Completed", tone: "neutral", meaning: "This campaign has ended." },
  rejected: { label: "Rejected", tone: "critical", meaning: "This campaign cannot run." },
};
export const creativeStatus: Record<CreativeStatus, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "neutral" },
  queued: { label: "Waiting to render", tone: "brand" },
  rendering: { label: "Rendering", tone: "brand" },
  render_failed: { label: "Render failed", tone: "critical" },
  ready_for_approval: { label: "Needs your approval", tone: "caution" },
  approved: { label: "Approved", tone: "positive" },
  rejected: { label: "Changes requested", tone: "critical" },
};
export const leadStatus: Record<LeadStatus, { label: string; tone: Tone }> = {
  new: { label: "New", tone: "brand" },
  contacted: { label: "Contacted", tone: "neutral" },
  qualified: { label: "Qualified", tone: "caution" },
  booked: { label: "Booked", tone: "navy" },
  won: { label: "Won", tone: "positive" },
  lost: { label: "Lost", tone: "neutral" },
};
export const confidenceLabel: Labels<Lead["attribution"]["confidence"]> = {
  verified: "Verified",
  likely: "Likely",
  possible: "Possible",
  unknown: "Unknown",
};
export const daypartLabel: Labels<Daypart> = {
  early_morning: "Early morning, 5 to 9 AM",
  daytime: "Daytime, 9 AM to 4 PM",
  early_evening: "Early evening, 4 to 7 PM",
  prime_time: "Prime time, 7 to 11 PM",
  late_night: "Late night, 11 PM to 1 AM",
};
export const hazardLabel: Labels<WeatherHazard> = {
  hail: "Hail",
  severe_thunderstorm: "Severe thunderstorms",
  high_wind: "High winds",
  tornado: "Tornadoes",
  extreme_heat: "Extreme heat",
  freeze: "Freezing temperatures",
  heavy_rain: "Heavy rain",
  flood: "Flooding",
  snowstorm: "Snowstorms",
};
export const evidenceLabel: Record<WeatherEvidence, { label: string; meaning: string; tone: Tone }> = {
  forecast: { label: "Forecast", meaning: "This weather may happen.", tone: "neutral" },
  watch: { label: "Watch", meaning: "Conditions are right for it.", tone: "brand" },
  warning: {
    label: "Warning",
    meaning: "It is happening or about to. This does not mean anything was damaged.",
    tone: "caution",
  },
  observed_report: {
    label: "Observed report",
    meaning: "Someone reported seeing it on the ground. Still not proof of damage.",
    tone: "caution",
  },
  confirmed_damage: {
    label: "Confirmed damage",
    meaning: "Damage was verified by an inspection or official survey.",
    tone: "critical",
  },
};
export const roleLabel: Labels<Role> = {
  owner: "Owner",
  manager: "Manager",
  viewer: "Viewer",
  agency_admin: "Agency admin",
  platform_admin: "ContractorTV admin",
};
