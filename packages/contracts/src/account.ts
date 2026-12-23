import { z } from "zod";
import { Cents, HexColor, Id, Industry, IsoDateTime, Phone, WebUrl } from "./common";
import { TargetArea } from "./geo";

export const Role = z.enum(["owner", "manager", "viewer", "agency_admin", "platform_admin"]);
export type Role = z.infer<typeof Role>;

export const Session = z.object({
  user: z.object({ id: Id, email: z.email(), fullName: z.string() }),
  /** Accounts this user may act on. The active one scopes every request server-side. */
  memberships: z.array(z.object({ accountId: Id, accountName: z.string(), role: Role })).min(1),
  activeAccountId: Id,
  onboardingComplete: z.boolean(),
  expiresAt: IsoDateTime,
  /** True only when served by mock adapters. The UI shows a persistent banner. */
  isDemo: z.boolean().default(false),
});
export type Session = z.infer<typeof Session>;

export const LoginInput = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
export const SignupInput = z.object({
  fullName: z.string().trim().min(2, "Enter your full name"),
  businessName: z.string().trim().min(2, "Enter your business name"),
  email: z.email("Enter a valid email address"),
  password: z.string().min(12, "Use at least 12 characters"),
  acceptTerms: z.literal(true, { error: "Accept the terms to create an account" }),
});

export const DemoRequestInput = z.object({
  fullName: z.string().trim().min(2, "Enter your name"),
  businessName: z.string().trim().min(2, "Enter your business name"),
  email: z.email("Enter a valid email address"),
  phone: Phone,
  industry: Industry,
  monthlyBudget: z.enum(["under_1500", "1500_5000", "5000_15000", "over_15000"]),
  preferredTime: z.enum(["morning", "midday", "afternoon"]),
  notes: z.string().max(1000).default(""),
});

export const CampaignObjective = z.enum([
  "brand_awareness",
  "phone_calls",
  "website_traffic",
  "lead_generation",
  "seasonal_promotion",
  "storm_response",
]);
export type CampaignObjective = z.infer<typeof CampaignObjective>;

export const Address = z.object({
  street: z.string().trim().min(3, "Enter a street address"),
  city: z.string().trim().min(2, "Enter a city"),
  state: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use the 2-letter state code")
    .toUpperCase(),
  zip: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Enter a 5-digit ZIP code"),
});

export const BrandColors = z.object({ primary: HexColor, secondary: HexColor });

export const BusinessProfile = z.object({
  businessName: z.string().trim().min(2, "Enter your business name").max(80),
  industry: Industry,
  website: WebUrl,
  phone: Phone,
  address: Address,
  contactName: z.string().trim().min(2, "Enter a contact name"),
  contactEmail: z.email("Enter a valid email address"),
  licenseNumber: z.string().max(40).default(""),
  logoAssetId: Id.nullable().default(null),
  logoUrl: z.string().nullable().default(null),
  brandColors: BrandColors,
  services: z.array(z.string().trim().min(1).max(60)).min(1, "Choose at least one service").max(30),
  serviceAreas: z.array(TargetArea).min(1, "Add at least one service area"),
  averageJobValueCents: Cents.min(100, "Enter your average job value"),
  monthlyBudgetCents: Cents.min(50_000, "Enter a monthly budget of at least $500"),
  objectives: z.array(CampaignObjective).min(1, "Choose at least one goal"),
});
export type BusinessProfile = z.infer<typeof BusinessProfile>;
export type BusinessProfileInput = z.input<typeof BusinessProfile>;

/** Onboarding answers so far. Fields are loosely typed on purpose: a draft may hold half-typed values. */
export const OnboardingDraft = z.object({
  step: z.number().int().min(0).max(4),
  values: z.record(z.string(), z.unknown()),
  updatedAt: IsoDateTime.nullable(),
});
export type OnboardingDraft = z.infer<typeof OnboardingDraft>;

export const TeamMember = z.object({
  id: Id,
  fullName: z.string(),
  email: z.email(),
  role: Role,
  status: z.enum(["active", "invited"]),
});
export type TeamMember = z.infer<typeof TeamMember>;
export const InviteInput = z.object({
  email: z.email("Enter a valid email address"),
  role: z.enum(["manager", "viewer"]),
});

/** Forward declaration for white label support. Not consumed by the MVP UI beyond defaults. */
export const TenantBranding = z.object({
  tenantId: Id,
  productName: z.string(),
  logoUrl: z.string().nullable(),
  colors: BrandColors,
  customDomain: z.string().nullable(),
  customDomainStatus: z.enum(["none", "pending_dns", "verified", "failed"]),
});
export type TenantBranding = z.infer<typeof TenantBranding>;
