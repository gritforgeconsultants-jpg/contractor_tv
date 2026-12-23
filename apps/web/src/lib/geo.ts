import type { LngLat, TargetArea } from "@ctv/contracts";
import type { Feature, FeatureCollection, MultiPolygon } from "geojson";
import raw from "@/data/demo-geo.json";

export interface ZipProps {
  id: string;
  name: string;
  city: string;
  county: string;
  center: LngLat;
  households: number;
  squareMiles: number;
}
export interface CountyProps {
  id: string;
  name: string;
  core: boolean;
  center: LngLat;
  households: number;
}
/** County shapes are real; ZIP shapes are approximations for the demo market. See scripts/generate-geo.mjs. */
export const geoShapes = raw as unknown as {
  market: string;
  zips: FeatureCollection<MultiPolygon, ZipProps>;
  counties: FeatureCollection<MultiPolygon, CountyProps>;
  cities: { id: string; name: string; center: LngLat; households: number; zips: string[] }[];
};
export type ZipFeature = Feature<MultiPolygon, ZipProps>;

const rad = (d: number) => (d * Math.PI) / 180;
export function milesBetween([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const h =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
}

export const areaLabel = (a: TargetArea) =>
  a.type === "radius" ? `${a.radiusMiles} miles around ${a.name}` : a.name;

/** Expands any mix of areas to a de-duplicated ZIP set, so overlaps are never double counted or double painted. */
export function zipsIn(areas: TargetArea[]): Set<string> {
  const out = new Set<string>();
  for (const a of areas) {
    if (a.type === "zip") out.add(a.id);
    else if (a.type === "city") geoShapes.cities.find((c) => c.id === a.id)?.zips.forEach((z) => out.add(z));
    else
      for (const { properties: z } of geoShapes.zips.features)
        if (a.type === "county" ? z.county === a.id : milesBetween(z.center, a.center) <= a.radiusMiles)
          out.add(z.id);
  }
  return out;
}
