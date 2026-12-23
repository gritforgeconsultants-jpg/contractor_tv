"use client";
import type { AdProvider, GeoLocation, TargetArea, TargetingMethod } from "@ctv/contracts";
import { Button, Dialog, Field, Input, Notice, Segmented, Select, Slider, cn } from "@ctv/ui";
import { useQuery } from "@tanstack/react-query";
import { Ban, Bookmark, MapPin, Plus, Search, Trash2, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { formatCompact } from "@/lib/format";
import { areaLabel, geoShapes } from "@/lib/geo";
import { api } from "@/services";
import { useAction, useAreaSummary, useTerritories } from "@/services/queries";
import { areaCircles, areaRegions, type Areas } from "./area-map";
import { MapView } from "./map";

interface AreaPickerProps extends Areas {
  onChange: (areas: Areas) => void;
  /** Omit when no ad provider is involved, as in onboarding. */
  capabilities?: AdProvider["capabilities"];
  providerName?: string;
  allowExclusions?: boolean;
  allowTerritories?: boolean;
  error?: string;
}
const methods: { value: TargetingMethod; label: string }[] = [
  { value: "zip", label: "ZIP" },
  { value: "city", label: "City" },
  { value: "county", label: "County" },
  { value: "radius", label: "Radius" },
];
const everything: TargetingMethod[] = ["zip", "city", "county", "radius"];

export function toggleArea(list: TargetArea[], area: TargetArea): TargetArea[] {
  return list.some((a) => a.id === area.id) ? list.filter((a) => a.id !== area.id) : [...list, area];
}

export function AreaPicker({
  include,
  exclude,
  onChange,
  capabilities,
  providerName,
  allowExclusions = true,
  allowTerritories = true,
  error,
}: AreaPickerProps) {
  const supported = capabilities?.targeting ?? everything;
  const [picked, setMethod] = useState<TargetingMethod>("zip");
  const method = supported.includes(picked) ? picked : supported[0]!;
  const canExclude = allowExclusions && (capabilities?.exclusions ?? true);
  const [wantsExclude, setWantsExclude] = useState(false);
  const mode = canExclude && wantsExclude ? "exclude" : "include";
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim());
  const [radius, setRadius] = useState(10);
  const maxRadius = capabilities?.maxRadiusMiles ?? 50;
  const [saveOpen, setSaveOpen] = useState(false);
  const [territoryName, setTerritoryName] = useState("");

  const territories = useTerritories();
  const summary = useAreaSummary(include, exclude);
  const results = useQuery({
    queryKey: ["geo-search", search, method],
    queryFn: () => api.geo.search({ query: search, type: method === "radius" ? undefined : method }),
    enabled: search.length > 1,
  });
  const save = useAction((client, name: string) => client.geo.saveTerritory({ name, include, exclude }), {
    success: "Territory saved.",
    onSuccess: () => {
      setSaveOpen(false);
      setTerritoryName("");
    },
  });
  const remove = useAction((client, id: string) => client.geo.deleteTerritory({ id }), {
    success: "Territory deleted.",
  });

  function toggle(area: TargetArea) {
    if (mode === "include")
      onChange({ include: toggleArea(include, area), exclude: exclude.filter((a) => a.id !== area.id) });
    else onChange({ include, exclude: toggleArea(exclude, area) });
  }
  function choose(l: GeoLocation) {
    if (method === "radius") addRadius(l.center, l.name);
    else toggle(l as TargetArea);
    setQuery("");
  }
  function addRadius(center: GeoLocation["center"], name: string) {
    toggle({
      id: `radius:${center.join(",")}`,
      type: "radius",
      center,
      name,
      detail: "Texas",
      radiusMiles: Math.min(radius, maxRadius),
      estimatedHouseholds: 0,
    });
  }
  function clickZip(id: string) {
    const zip = geoShapes.zips.features.find((z) => z.properties.id === id)?.properties;
    if (!zip) return;
    if (method === "zip")
      return toggle({
        id,
        type: "zip",
        name: zip.name,
        detail: zip.city,
        center: zip.center,
        estimatedHouseholds: zip.households,
      });
    if (method === "county") {
      const c = geoShapes.counties.features.find((x) => x.properties.id === zip.county)!.properties;
      return toggle({
        id: c.id,
        type: "county",
        name: c.name,
        detail: "Texas",
        center: c.center,
        estimatedHouseholds: c.households,
      });
    }
    const city = geoShapes.cities.find((x) => x.zips.includes(id));
    if (city)
      toggle({
        id: city.id,
        type: "city",
        name: city.name,
        detail: "Texas",
        center: city.center,
        estimatedHouseholds: city.households,
      });
  }

  const regions = useMemo(() => areaRegions({ include, exclude }), [include, exclude]);
  const circles = useMemo(() => areaCircles({ include, exclude }), [include, exclude]);
  const territory = territories.data?.find(
    (t) =>
      JSON.stringify(t.include.map((a) => a.id)) === JSON.stringify(include.map((a) => a.id)) &&
      t.exclude.length === exclude.length,
  );
  const usable = (list: TargetArea[]) => list.filter((a) => supported.includes(a.type));

  const list = (areas: TargetArea[], kind: "include" | "exclude") => (
    <ul className="space-y-1">
      {areas.map((a) => (
        <li key={a.id} className="flex items-center gap-2 rounded-lg bg-canvas py-1 pr-1 pl-2.5 text-sm">
          {kind === "include" ? (
            <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
          ) : (
            <Ban className="size-3.5 shrink-0 text-critical" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1 truncate">
            {areaLabel(a)}
            {!supported.includes(a.type) && <span className="text-critical"> (not supported)</span>}
          </span>
          <Button
            variant="ghost"
            size="iconSm"
            aria-label={`Remove ${areaLabel(a)}`}
            onClick={() =>
              onChange({
                include: kind === "include" ? include.filter((x) => x.id !== a.id) : include,
                exclude: kind === "exclude" ? exclude.filter((x) => x.id !== a.id) : exclude,
              })
            }
          >
            <X />
          </Button>
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className={cn("overflow-hidden rounded-xl border bg-surface shadow-panel", error && "border-critical")}
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
        <Segmented
          label="Select by"
          value={method}
          onChange={setMethod}
          options={methods.filter((m) => supported.includes(m.value))}
        />
        {canExclude && (
          <Segmented
            label="Add or exclude"
            value={mode}
            onChange={(v) => setWantsExclude(v === "exclude")}
            options={[
              { value: "include", label: "Add areas" },
              { value: "exclude", label: "Exclude areas" },
            ]}
          />
        )}
        {allowTerritories && (territories.data?.length ?? 0) > 0 && (
          <div className="ml-auto flex items-center gap-1">
            <Select
              aria-label="Saved territories"
              className="w-52"
              value={territory?.id ?? ""}
              onChange={(e) => {
                const t = territories.data?.find((x) => x.id === e.target.value);
                if (t) onChange({ include: usable(t.include), exclude: canExclude ? usable(t.exclude) : [] });
              }}
            >
              <option value="">Saved territories</option>
              {territories.data?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
            {territory && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete territory ${territory.name}`}
                onClick={() => remove.mutate(territory.id)}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        )}
      </div>
      {providerName && supported.length < everything.length && (
        <p className="border-b border-line bg-canvas px-4 py-2 text-[0.8125rem] text-ink-2">
          {providerName} does not support{" "}
          {methods
            .filter((m) => !supported.includes(m.value))
            .map((m) => (m.value === "zip" ? "ZIP" : m.value))
            .join(" or ")}{" "}
          targeting{canExclude ? "" : ", or exclusions"}.
        </p>
      )}
      <div className="grid lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 border-b border-line p-4 lg:max-h-[30rem] lg:overflow-y-auto lg:border-r lg:border-b-0">
          <div>
            <Field
              label={
                method === "radius"
                  ? "Center the circle on"
                  : `Find a ${method === "zip" ? "ZIP code" : method}`
              }
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  autoComplete="off"
                  className="pl-9"
                  placeholder={method === "zip" ? "75074 or Plano" : method === "county" ? "Collin" : "Plano"}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (results.data?.[0]) choose(results.data[0]);
                    }
                  }}
                />
              </div>
            </Field>
            <div aria-live="polite">
              {search.length > 1 && results.data && (
                <ul
                  className="mt-1.5 overflow-hidden rounded-lg border border-line"
                  aria-label="Search results"
                >
                  {results.data.length === 0 && (
                    <li className="px-3 py-2.5 text-sm text-ink-3">
                      No matches in the demo market. Try Dallas, 75201 or Denton.
                    </li>
                  )}
                  {results.data.map((l) => (
                    <li key={l.id} className="border-t border-line first:border-t-0">
                      <button
                        type="button"
                        className="flex min-h-10 w-full items-center gap-2 px-3 text-left text-sm hover:bg-subtle"
                        onClick={() => choose(l)}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-semibold">{l.name}</span>{" "}
                          <span className="text-ink-3">{l.detail}</span>
                        </span>
                        <Plus className="size-4 text-ink-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {method === "radius" && (
            <div>
              <div className="flex justify-between text-sm">
                <span className="font-semibold">Distance</span>
                <span className="tabular-nums">{Math.min(radius, maxRadius)} miles</span>
              </div>
              <Slider
                label="Distance in miles"
                min={1}
                max={maxRadius}
                value={[Math.min(radius, maxRadius)]}
                onValueChange={([v]) => setRadius(v!)}
              />
              <p className="text-[0.8125rem] text-ink-3">Search for a center, or click the map.</p>
            </div>
          )}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Selected areas</h3>
              {include.length + exclude.length > 0 && (
                <Button variant="link" size="sm" onClick={() => onChange({ include: [], exclude: [] })}>
                  Clear all
                </Button>
              )}
            </div>
            {include.length ? (
              list(include, "include")
            ) : (
              <p className="text-sm text-ink-3">Nothing yet. Search, or click the map.</p>
            )}
            {exclude.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-sm font-semibold">Excluded</h3>
                {list(exclude, "exclude")}
              </div>
            )}
          </div>
        </div>
        <MapView
          className="h-80 lg:h-[30rem]"
          label={`Service area map. ${include.length} areas selected, ${exclude.length} excluded. Use the search box and list to change them with a keyboard.`}
          regions={regions}
          circles={circles}
          onRegionClick={method === "radius" ? undefined : clickZip}
          onMapClick={method === "radius" ? (at) => addRadius(at, "map point") : undefined}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-line px-4 py-3">
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm" aria-live="polite">
          {(
            [
              [
                "Households, estimated",
                summary.data && include.length ? formatCompact(summary.data.estimatedHouseholds) : "0",
              ],
              ["ZIP codes", summary.data && include.length ? summary.data.zipCount : 0],
              ["Square miles", summary.data && include.length ? formatCompact(summary.data.squareMiles) : 0],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-ink-3">{k}</dt>
              <dd className="font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {allowTerritories && include.length > 0 && !territory && (
          <Button variant="secondary" size="sm" className="ml-auto" onClick={() => setSaveOpen(true)}>
            <Bookmark /> Save territory
          </Button>
        )}
      </div>
      {include.length > 0 &&
        summary.data?.warnings.map((w) => (
          <Notice key={w} tone="caution" className="rounded-none border-x-0 border-b-0">
            {w}
          </Notice>
        ))}
      {error && (
        <p role="alert" className="border-t border-line px-4 py-2.5 text-sm font-medium text-critical">
          {error}
        </p>
      )}
      <Dialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        title="Save territory"
        description="Reuse these areas in other campaigns and storm triggers."
        footer={
          <Button loading={save.isPending} onClick={() => save.mutate(territoryName)}>
            Save territory
          </Button>
        }
      >
        <Field label="Territory name">
          <Input
            value={territoryName}
            onChange={(e) => setTerritoryName(e.target.value)}
            placeholder="North suburbs"
          />
        </Field>
      </Dialog>
    </div>
  );
}
