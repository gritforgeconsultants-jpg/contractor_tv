import type { LngLat } from "@ctv/contracts";
import type { MultiPolygon } from "geojson";

export interface MapRegion {
  id: string;
  name: string;
  geometry: MultiPolygon;
  /** Null draws an outline only. */
  fill: string | null;
  /** Shown on hover. */
  detail?: string;
}
export interface MapCircle {
  id: string;
  center: LngLat;
  radiusMiles: number;
  color: string;
}
export interface MapViewProps {
  /** Describes the map for people who cannot see it. The same facts must also appear as text on the page. */
  label: string;
  regions: MapRegion[];
  circles?: MapCircle[];
  onRegionClick?: (id: string) => void;
  onMapClick?: (at: LngLat) => void;
  className?: string;
}
export const mapColors = { include: "#6f9bff", exclude: "#d9695f", idle: "#ffffff" };
/** Light to dark: more of the measure. */
export const ramp = ["#e3ebff", "#b9cdff", "#86a9ff", "#4c7dff", "#1f4fd8", "#163a9e"];
export const rampColor = (value: number, max: number) =>
  max <= 0 || value <= 0
    ? ramp[0]!
    : ramp[Math.min(ramp.length - 1, 1 + Math.floor((value / max) * (ramp.length - 1.001)))]!;
