import type { DateRange } from "@ctv/contracts";
import { addDays, monthBounds } from "./dates";

export type Preset = "7" | "30" | "90" | "month" | "custom";
export function presetRange(preset: Exclude<Preset, "custom">, today: string): DateRange {
  if (preset === "month") return { from: monthBounds(today).from, to: today };
  return { from: addDays(today, 1 - Number(preset)), to: today };
}
