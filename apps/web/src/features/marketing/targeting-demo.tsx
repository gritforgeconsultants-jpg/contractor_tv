"use client";
import type { TargetArea } from "@ctv/contracts";
import { Field, Segmented, Select, Slider } from "@ctv/ui";
import { useMemo, useState } from "react";
import { AreaMap } from "@/components/area-map";
import { formatCompact } from "@/lib/format";
import { geoShapes, zipsIn } from "@/lib/geo";

const cities = geoShapes.cities.filter((c) =>
  ["Plano", "Dallas", "Fort Worth", "Frisco", "Denton", "Arlington", "McKinney", "Irving"].includes(c.name),
);
const counties = geoShapes.counties.features.map((c) => c.properties).filter((c) => c.core);
const none: TargetArea[] = [];

export default function TargetingDemo() {
  const [method, setMethod] = useState<"radius" | "city" | "county">("radius");
  const [cityId, setCity] = useState((cities.find((c) => c.name === "Plano") ?? cities[0]!).id);
  const [countyId, setCounty] = useState(counties[0]!.id);
  const [miles, setMiles] = useState(12);
  const include = useMemo<TargetArea[]>(() => {
    if (method === "county") {
      const c = counties.find((x) => x.id === countyId)!;
      return [{ type: "county", id: c.id, name: c.name, center: c.center } as TargetArea];
    }
    const c = cities.find((x) => x.id === cityId)!;
    return [
      (method === "city"
        ? { type: "city", id: c.id, name: c.name, center: c.center }
        : { type: "radius", id: "demo", name: c.name, center: c.center, radiusMiles: miles }) as TargetArea,
    ];
  }, [method, cityId, countyId, miles]);
  const zips = zipsIn(include);
  const homes = geoShapes.zips.features.reduce(
    (s, z) => s + (zips.has(z.properties.id) ? z.properties.households : 0),
    0,
  );
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-panel lg:grid lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="space-y-6 p-6">
        <Segmented
          label="Targeting method"
          value={method}
          onChange={setMethod}
          options={[
            { value: "radius", label: "Radius" },
            { value: "city", label: "City" },
            { value: "county", label: "County" },
          ]}
        />
        {method === "county" ? (
          <Field label="County">
            <Select value={countyId} onChange={(e) => setCounty(e.target.value)}>
              {counties.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label={method === "radius" ? "Center on" : "City"}>
            <Select value={cityId} onChange={(e) => setCity(e.target.value)}>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {method === "radius" && (
          <Field group label={`Within ${miles} miles`}>
            <Slider
              label="Miles"
              value={[miles]}
              min={3}
              max={30}
              step={1}
              onValueChange={([v]) => setMiles(v ?? 3)}
            />
          </Field>
        )}
        <dl className="border-t border-line pt-5" aria-live="polite">
          <dt className="text-sm text-ink-2">Homes in this area, estimated</dt>
          <dd className="font-display text-3xl font-semibold tabular-nums">{formatCompact(homes)}</dd>
          <dd className="mt-1 text-sm text-ink-3">
            {zips.size} ZIP codes. Sample data for one Texas market. Not every home will see your ad.
          </dd>
        </dl>
      </div>
      <AreaMap include={include} exclude={none} className="h-80 lg:h-[27rem]" />
    </div>
  );
}
