import type { Creative, Scene } from "@ctv/contracts";

export const MIN_SCENE = 1;
export const MAX_SCENES = 8;
const half = (n: number) => Math.round(n * 2) / 2;

export function moveScene(scenes: Scene[], from: number, to: number): Scene[] {
  if (from === to || to < 0 || to >= scenes.length) return scenes;
  const next = [...scenes];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Scales every scene so the total is exact, in half-second steps, never below the minimum. */
export function fitScenes(scenes: Scene[], target: number): Scene[] {
  if (!scenes.length) return scenes;
  const total = scenes.reduce((s, x) => s + x.durationSec, 0);
  const out = scenes.map((s) => ({
    ...s,
    durationSec: Math.max(MIN_SCENE, half((s.durationSec / total) * target)),
  }));
  let gap = target - out.reduce((s, x) => s + x.durationSec, 0);
  // Give or take the rounding remainder from the longest scenes, where it is least noticeable.
  while (Math.abs(gap) >= 0.5) {
    const step = Math.sign(gap) * 0.5;
    const candidate = [...out]
      .sort((a, b) => b.durationSec - a.durationSec)
      .find((s) => s.durationSec + step >= MIN_SCENE);
    if (!candidate) break;
    candidate.durationSec += step;
    gap -= step;
  }
  return out;
}

export function newScene(): Scene {
  return {
    id: crypto.randomUUID(),
    label: "New scene",
    durationSec: 3,
    backdrop: "home_day",
    assetId: null,
    headline: "Your message here",
    subline: "",
    voiceover: "",
    textPosition: "bottom",
    showLogo: false,
    showPhone: false,
    showQr: false,
  };
}

/** Everything that blocks a render, in plain words. */
export function renderProblems(c: Pick<Creative, "scenes" | "durationSec" | "phone" | "qrUrl">): string[] {
  const total = c.scenes.reduce((s, x) => s + x.durationSec, 0);
  const out: string[] = [];
  if (Math.abs(total - c.durationSec) > 0.01)
    out.push(`Scenes add up to ${total} seconds. They need to equal ${c.durationSec}.`);
  if (!c.scenes.some((s) => (s.showPhone && c.phone) || (s.showQr && c.qrUrl)))
    out.push("Show a phone number or QR code in at least one scene, so viewers can respond.");
  return out;
}
