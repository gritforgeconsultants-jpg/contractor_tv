import { z } from "zod";
import { Id } from "./common";

export const TargetingMethod = z.enum(["zip", "city", "county", "radius"]);
export type TargetingMethod = z.infer<typeof TargetingMethod>;

export const LngLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
export type LngLat = z.infer<typeof LngLat>;

export const GeoLocation = z.object({
  /** Stable key: "zip:75201", "county:48113", "city:dallas-tx". */
  id: Id,
  type: z.enum(["zip", "city", "county"]),
  name: z.string(),
  detail: z.string(),
  center: LngLat,
  /** Households in the area. An estimate, never an addressable CTV audience count. */
  estimatedHouseholds: z.number().int().nonnegative(),
});
export type GeoLocation = z.infer<typeof GeoLocation>;

export const TargetArea = z.discriminatedUnion("type", [
  GeoLocation.extend({ type: z.literal("zip") }),
  GeoLocation.extend({ type: z.literal("city") }),
  GeoLocation.extend({ type: z.literal("county") }),
  GeoLocation.extend({ type: z.literal("radius"), radiusMiles: z.number().min(1).max(100) }),
]);
export type TargetArea = z.infer<typeof TargetArea>;

export const Territory = z.object({
  id: Id,
  name: z.string().trim().min(2, "Name this territory").max(60),
  include: z.array(TargetArea).min(1, "Add at least one area"),
  exclude: z.array(TargetArea),
});
export type Territory = z.infer<typeof Territory>;

export const AreaSummary = z.object({
  estimatedHouseholds: z.number().int().nonnegative(),
  zipCount: z.number().int().nonnegative(),
  squareMiles: z.number().nonnegative(),
  warnings: z.array(z.string()),
});
export type AreaSummary = z.infer<typeof AreaSummary>;
