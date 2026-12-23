import type { AreaSummary, GeoLocation, TargetArea } from "@ctv/contracts";
import { geoShapes, zipsIn } from "@/lib/geo";

export { zipsIn };

const { zips, counties, cities } = geoShapes;
const countyName = new Map(counties.features.map((c) => [c.properties.id, c.properties.name]));

export const locations: GeoLocation[] = [
  ...cities.map((c) => ({
    id: c.id,
    type: "city" as const,
    name: c.name,
    detail: "Texas",
    center: c.center,
    estimatedHouseholds: c.households,
  })),
  ...counties.features.map(({ properties: c }) => ({
    id: c.id,
    type: "county" as const,
    name: c.name,
    detail: "Texas",
    center: c.center,
    estimatedHouseholds: c.households,
  })),
  ...zips.features.map(({ properties: z }) => ({
    id: z.id,
    type: "zip" as const,
    name: z.name,
    detail: `${z.city}, ${countyName.get(z.county)}`,
    center: z.center,
    estimatedHouseholds: z.households,
  })),
];
const byId = new Map(locations.map((l) => [l.id, l]));

export function location(id: string): TargetArea {
  const found = byId.get(id);
  if (!found) throw new Error(`Unknown demo location ${id}`);
  return found as TargetArea;
}

export function searchLocations(query: string, type?: GeoLocation["type"]): GeoLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const score = (l: GeoLocation) => {
    const name = l.name.toLowerCase();
    return name === q
      ? 0
      : name.startsWith(q)
        ? 1
        : l.detail.toLowerCase().startsWith(q)
          ? 2
          : name.includes(q)
            ? 3
            : 9;
  };
  return locations
    .filter((l) => (!type || l.type === type) && score(l) < 9)
    .sort((a, b) => score(a) - score(b) || b.estimatedHouseholds - a.estimatedHouseholds)
    .slice(0, 8);
}

export function summarize(include: TargetArea[], exclude: TargetArea[]): AreaSummary {
  const removed = zipsIn(exclude);
  const added = zipsIn(include);
  const covered = zips.features.filter((z) => added.has(z.properties.id));
  const kept = covered.filter((z) => !removed.has(z.properties.id));
  const estimatedHouseholds = kept.reduce((s, z) => s + z.properties.households, 0);
  const warnings: string[] = [];
  if (include.length && !kept.length)
    warnings.push(
      covered.length
        ? "Your exclusions remove every area you selected."
        : "The demo map has no household data for this area. Try Dallas, Tarrant, Collin or Denton County.",
    );
  else if (include.length && estimatedHouseholds < 20_000)
    warnings.push("This is a small area. TV budgets work harder with at least 20,000 households.");
  return {
    estimatedHouseholds,
    zipCount: kept.length,
    squareMiles: Math.round(kept.reduce((s, z) => s + z.properties.squareMiles, 0)),
    warnings,
  };
}
