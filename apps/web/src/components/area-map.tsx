"use client";
import type { TargetArea } from "@ctv/contracts";
import { useMemo } from "react";
import { areaLabel, geoShapes, zipsIn } from "@/lib/geo";
import { MapView } from "./map";
import { mapColors, type MapRegion } from "./map/types";

export interface Areas {
  include: TargetArea[];
  exclude: TargetArea[];
}
export function areaRegions({ include, exclude }: Areas): MapRegion[] {
  const added = zipsIn(include);
  const removed = zipsIn(exclude);
  return geoShapes.zips.features.map((z) => {
    const p = z.properties;
    const state = removed.has(p.id) ? "excluded" : added.has(p.id) ? "included" : null;
    return {
      id: p.id,
      name: `${p.name} ${p.city}`,
      geometry: z.geometry,
      fill: state === "excluded" ? mapColors.exclude : state ? mapColors.include : mapColors.idle,
      detail: state ?? undefined,
    };
  });
}
export function areaCircles({ include, exclude }: Areas) {
  const draw = (list: TargetArea[], color: string) =>
    list.flatMap((a) =>
      a.type === "radius" ? [{ id: a.id, center: a.center, radiusMiles: a.radiusMiles, color }] : [],
    );
  return [...draw(include, "#1f5eff"), ...draw(exclude, "#b42318")];
}

export function AreaMap({ include, exclude, className }: Areas & { className?: string }) {
  const regions = useMemo(() => areaRegions({ include, exclude }), [include, exclude]);
  const circles = useMemo(() => areaCircles({ include, exclude }), [include, exclude]);
  return (
    <MapView
      className={className}
      regions={regions}
      circles={circles}
      label={`Map of targeted areas: ${include.map(areaLabel).join(", ") || "none"}.${exclude.length ? ` Excluded: ${exclude.map(areaLabel).join(", ")}.` : ""}`}
    />
  );
}
