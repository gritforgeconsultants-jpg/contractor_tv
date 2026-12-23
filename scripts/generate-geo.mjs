/**
 * Builds apps/web/src/data/demo-geo.json for the demo market (Dallas–Fort Worth).
 * County shapes are real (us-atlas, from public US Census data). ZIP centers come from the `zipcodes` package.
 * ZIP shapes are Voronoi cells around those centers, so they approximate and are NOT official boundaries.
 * Household counts are invented for demonstration, seeded from the ZIP so they are stable.
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoArea, geoCentroid, geoContains } from "d3-geo";
import { Delaunay } from "d3-delaunay";
import polygonClipping from "polygon-clipping";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const atlas = require("us-atlas/counties-10m.json");
const zipcodes = require("zipcodes");
const CORE = ["48113", "48439", "48085", "48121"]; // Dallas, Tarrant, Collin, Denton
const OUTER = ["48139", "48251", "48257", "48367", "48397", "48497", "48231", "48221", "48349", "48425"];
const SQ_MILES_PER_STERADIAN = 3958.8 ** 2;

const round = (c) => (typeof c === "number" ? Math.round(c * 1e4) / 1e4 : c.map(round));
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, "-");
/** d3-geo wants clockwise exterior rings; polygon-clipping emits counter-clockwise. */
const rewind = (f) =>
  geoArea(f) > 1
    ? {
        ...f,
        geometry: {
          ...f.geometry,
          coordinates: f.geometry.coordinates.map((p) => p.map((r) => [...r].reverse())),
        },
      }
    : f;
const multi = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

const all = feature(atlas, atlas.objects.counties).features.filter((f) => [...CORE, ...OUTER].includes(f.id));
const core = all.filter((f) => CORE.includes(f.id));

const seen = new Set();
const zips = Object.values(zipcodes.codes)
  .filter((z) => z.state === "TX" && /^7[56]/.test(z.zip))
  .filter((z) => {
    const key = `${z.latitude.toFixed(2)},${z.longitude.toFixed(2)}`;
    if (seen.has(key)) return false; // PO-box ZIPs share their post office's coordinates
    seen.add(key);
    return true;
  })
  .map((z) => ({ ...z, county: core.find((c) => geoContains(c, [z.longitude, z.latitude])) }))
  .filter((z) => z.county);

const bbox = [-98.2, 32, -95.8, 34];
// One diagram per county, so cells fill their county exactly and never leave gaps along its border.
const cellOf = new Map();
for (const county of core) {
  const members = zips.filter((z) => z.county === county);
  const cells = Delaunay.from(members.map((z) => [z.longitude, z.latitude])).voronoi(bbox);
  members.forEach((z, i) => cellOf.set(z, cells.cellPolygon(i)));
}
const zipFeatures = zips.flatMap((z) => {
  const clipped = polygonClipping.intersection([cellOf.get(z)], multi(z.county.geometry));
  if (!clipped.length) return [];
  const f = rewind({
    type: "Feature",
    geometry: { type: "MultiPolygon", coordinates: round(clipped) },
    properties: {},
  });
  const h = hash(z.zip);
  const id = `zip:${z.zip}`;
  return [
    {
      ...f,
      id,
      properties: {
        id,
        name: z.zip,
        city: z.city,
        county: `county:${z.county.id}`,
        center: round([z.longitude, z.latitude]),
        households: 4200 + (h % 14800),
        squareMiles: Math.round(geoArea(f) * SQ_MILES_PER_STERADIAN * 10) / 10,
      },
    },
  ];
});
const countyFeatures = all.map((c) => {
  const id = `county:${c.id}`;
  const members = zipFeatures.filter((z) => z.properties.county === id);
  const f = rewind({
    type: "Feature",
    geometry: { type: "MultiPolygon", coordinates: round(multi(c.geometry)) },
    properties: {},
  });
  return {
    ...f,
    id,
    properties: {
      id,
      name: `${c.properties.name} County`,
      core: CORE.includes(c.id),
      center: round(geoCentroid(c)),
      households: members.reduce((s, m) => s + m.properties.households, 0),
    },
  };
});
const cities = Object.values(Object.groupBy(zipFeatures, (z) => z.properties.city))
  .map((group) => {
    const avg = (k) => group.reduce((s, z) => s + z.properties.center[k], 0) / group.length;
    const name = group[0].properties.city;
    return {
      id: `city:${slug(name)}-tx`,
      name,
      center: round([avg(0), avg(1)]),
      households: group.reduce((s, z) => s + z.properties.households, 0),
      zips: group.map((z) => z.id),
    };
  })
  .sort((a, b) => b.households - a.households);

const out = JSON.stringify({
  market: "Dallas–Fort Worth, Texas",
  counties: { type: "FeatureCollection", features: countyFeatures },
  zips: { type: "FeatureCollection", features: zipFeatures },
  cities,
});
writeFileSync(new URL("../apps/web/src/data/demo-geo.json", import.meta.url), out);
console.log(
  `${zipFeatures.length} ZIPs, ${cities.length} cities, ${countyFeatures.length} counties, ${(out.length / 1024) | 0} KB`,
);
