"use client";
import type { Industry } from "@ctv/contracts";
import { Chips, Field, Input, Select, cn } from "@ctv/ui";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { fillScenes, templateFor, templates } from "@/data/templates";
import { CommercialPlayer, usePlayback } from "@/features/studio/player";
import { sceneAt, type RenderableCreative } from "@/features/studio/render";
import { industryLabel } from "@/lib/labels";

const palettes = [
  { name: "Navy and amber", primary: "#12355B", secondary: "#F2A541" },
  { name: "Forest and gold", primary: "#1F4D3A", secondary: "#E9C46A" },
  { name: "Brick and sand", primary: "#7A2318", secondary: "#F3D9B1" },
  { name: "Charcoal and lime", primary: "#23272F", secondary: "#B6E24A" },
];
interface Demo {
  name: string;
  setName: (n: string) => void;
  industry: Industry;
  setIndustry: (i: Industry) => void;
}
const DemoContext = createContext<Demo | null>(null);
const useDemo = () => useContext(DemoContext)!;

/** The name typed in the hero follows the visitor down the page. */
export function DemoProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState<Industry>("roofing");
  const value = useMemo(() => ({ name, setName, industry, setIndustry }), [name, industry]);
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

function useSample(seconds: 15 | 30, palette = palettes[0]!): RenderableCreative {
  const { name, industry } = useDemo();
  return useMemo(() => {
    const businessName = name.trim() || "Your Company";
    const scenes = templateFor(industry).scenes[seconds === 15 ? "s15" : "s30"];
    return {
      businessName,
      phone: "(555) 555-0100",
      qrUrl: "https://example.com",
      logoAssetId: null,
      brandColors: palette,
      scenes: fillScenes(scenes, { businessName, offer: "" }, "demo"),
    };
  }, [name, industry, seconds, palette]);
}

const industries = templates.map((t) => t.industry);

export function HeroTv() {
  const { name, setName, industry, setIndustry } = useDemo();
  const creative = useSample(15);
  const playback = usePlayback(15);
  return (
    <div>
      <div className="rounded-[1.1rem] border-[10px] border-[#03070f] bg-[#03070f] shadow-[0_0_0_1px_#2a4170,0_40px_80px_-30px_#000]">
        <CommercialPlayer
          creative={creative}
          playback={playback}
          tone="navy"
          className="[&>canvas]:rounded-md [&>div]:px-2 [&>div]:pb-1"
        />
      </div>
      <div className="mx-auto h-3 w-40 rounded-b-xl bg-[#03070f]" aria-hidden="true" />
      <div className="mt-6 grid gap-4 text-ink sm:grid-cols-2">
        <label className="block text-sm font-semibold text-white">
          Put your name on it
          <Input
            className="mt-1.5 font-normal text-ink"
            maxLength={32}
            placeholder="Your business name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!playback.playing) playback.seek(11.5);
            }}
          />
        </label>
        <label className="block text-sm font-semibold text-white">
          Your trade
          <Select
            className="mt-1.5 font-normal text-ink"
            value={industry}
            onChange={(e) => {
              setIndustry(e.target.value as Industry);
              playback.seek(0);
            }}
          >
            {industries.map((i) => (
              <option key={i} value={i}>
                {industryLabel[i]}
              </option>
            ))}
          </Select>
        </label>
      </div>
    </div>
  );
}

export function CommercialDemo() {
  const { name, setName, industry, setIndustry } = useDemo();
  const [palette, setPalette] = useState(palettes[0]!);
  const creative = useSample(30, palette);
  const playback = usePlayback(30);
  const { index } = sceneAt(creative.scenes, playback.time);
  const starts = creative.scenes.map((_, i) =>
    creative.scenes.slice(0, i).reduce((s, x) => s + x.durationSec, 0),
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div>
        <CommercialPlayer creative={creative} playback={playback} />
        <p className="mt-3 text-[0.8125rem] text-ink-3">
          Illustrated sample. In the studio you can use your own photos and video instead.
        </p>
      </div>
      <div className="space-y-6">
        <Field group label="Trade">
          <Chips
            options={industries.map((i) => ({ value: i, label: industryLabel[i] }))}
            value={[industry]}
            onChange={(v) => {
              const next = v.find((x) => x !== industry);
              if (next) setIndustry(next);
            }}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Business name">
            <Input
              maxLength={32}
              value={name}
              placeholder="Your Company"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field group label="Colors">
            <div className="flex gap-2 pt-0.5">
              {palettes.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  aria-label={p.name}
                  aria-pressed={p === palette}
                  onClick={() => setPalette(p)}
                  className={cn(
                    "size-9 overflow-hidden rounded-full border-2 border-white ring-1 ring-line-strong",
                    p === palette && "ring-2 ring-brand",
                  )}
                  style={{ background: `linear-gradient(135deg, ${p.primary} 50%, ${p.secondary} 50%)` }}
                />
              ))}
            </div>
          </Field>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Script</h3>
          <ol className="border-l-2 border-line">
            {creative.scenes.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={i === index ? "step" : undefined}
                  onClick={() => playback.seek(starts[i]!)}
                  className={cn(
                    "-ml-0.5 block w-full border-l-2 border-transparent py-2 pl-4 text-left text-sm text-ink-2 hover:text-ink",
                    i === index && "border-brand text-ink",
                  )}
                >
                  <span className="mr-2 text-[0.8125rem] text-ink-3 tabular-nums">
                    0:{String(starts[i]).padStart(2, "0")}
                  </span>
                  {s.voiceover}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
