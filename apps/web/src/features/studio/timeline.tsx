"use client";
import type { Asset, Creative } from "@ctv/contracts";
import { Button, cn } from "@ctv/ui";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { CommercialFrame } from "./player";
import { MAX_SCENES, moveScene, newScene } from "./scenes";
import { totalDuration } from "./render";

interface TimelineProps {
  creative: Creative;
  assets: Asset[];
  selected: number;
  time: number;
  onSelect: (index: number) => void;
  onChange: (scenes: Creative["scenes"], select: number) => void;
}

function Thumb({ creative, index, assets }: { creative: Creative; index: number; assets: Asset[] }) {
  const scene = creative.scenes[index]!;
  const single = useMemo(() => ({ ...creative, scenes: [scene] }), [creative, scene]);
  return (
    <CommercialFrame
      creative={single}
      assets={assets}
      time={Math.min(1.2, scene.durationSec / 2)}
      className="rounded-md"
    />
  );
}

/** Block widths follow scene length. Reorder by dragging, or with the arrow buttons. */
export function Timeline({ creative, assets, selected, time, onSelect, onChange }: TimelineProps) {
  const { scenes } = creative;
  const total = totalDuration(scenes);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const move = (from: number, to: number) => onChange(moveScene(scenes, from, to), to);
  const off = Math.abs(total - creative.durationSec) > 0.01;
  return (
    <section aria-label="Timeline">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-[0.9375rem] font-semibold">
          Timeline{" "}
          <span
            className={cn(
              "ml-1 font-sans text-[0.8125rem] font-medium",
              off ? "text-critical" : "text-ink-3",
            )}
          >
            {total} of {creative.durationSec} seconds
          </span>
        </h2>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Move scene earlier"
          disabled={selected === 0}
          onClick={() => move(selected, selected - 1)}
        >
          <ChevronLeft /> Earlier
        </Button>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Move scene later"
          disabled={selected >= scenes.length - 1}
          onClick={() => move(selected, selected + 1)}
        >
          Later <ChevronRight />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={scenes.length >= MAX_SCENES}
          onClick={() => {
            const next = [...scenes];
            next.splice(selected + 1, 0, newScene());
            onChange(next, selected + 1);
          }}
        >
          <Plus /> Add scene
        </Button>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="relative min-w-[36rem]">
          <ol className="flex gap-1">
            {scenes.map((s, i) => (
              <li
                key={s.id}
                style={{ flexGrow: s.durationSec, flexBasis: 0 }}
                className={cn(
                  "min-w-20",
                  over === i && drag !== null && drag !== i && "outline-2 outline-offset-1 outline-brand",
                  drag === i && "opacity-40",
                )}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  setDrag(i);
                }}
                onDragOver={(e) => {
                  if (drag === null) return;
                  e.preventDefault();
                  setOver(i);
                }}
                onDrop={() => drag !== null && move(drag, i)}
                onDragEnd={() => {
                  setDrag(null);
                  setOver(null);
                }}
              >
                <button
                  type="button"
                  aria-pressed={i === selected}
                  onClick={() => onSelect(i)}
                  className={cn(
                    "block w-full rounded-lg border border-line bg-surface p-1.5 text-left",
                    i === selected && "border-brand bg-brand-soft ring-1 ring-brand",
                  )}
                >
                  <span className="block h-14 overflow-hidden rounded-md bg-navy-900 [&_canvas]:h-full [&_canvas]:object-cover">
                    <Thumb creative={creative} index={i} assets={assets} />
                  </span>
                  <span className="mt-1 flex justify-between gap-1 text-xs">
                    <span className="truncate font-semibold">
                      {i + 1}. {s.label}
                    </span>
                    <span className="text-ink-3 tabular-nums">{s.durationSec}s</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {total > 0 && (
            <span
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-critical"
              style={{ left: `${(time / total) * 100}%` }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
    </section>
  );
}
