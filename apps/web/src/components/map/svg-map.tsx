"use client";
import { Button } from "@ctv/ui";
import { geoCircle, geoMercator, geoPath } from "d3-geo";
import { Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { geoShapes } from "@/lib/geo";
import { mapColors, type MapViewProps } from "./types";

const W = 800;
const H = 620;
const MILES_PER_DEGREE = 69.09;
const core = {
  type: "FeatureCollection" as const,
  features: geoShapes.counties.features.filter((c) => c.properties.core),
};
const projection = geoMercator().fitExtent(
  [
    [24, 24],
    [W - 24, H - 24],
  ],
  core,
);
const path = geoPath(projection);
const counties = geoShapes.counties.features.map((c) => ({
  id: c.properties.id,
  d: path(c) ?? "",
  name: c.properties.name.replace(" County", ""),
  at: projection(c.properties.center)!,
  core: c.properties.core,
}));

export default function SvgMap({ label, regions, circles = [], onRegionClick, onMapClick }: MapViewProps) {
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  /** SVG units per screen pixel at rest, so labels keep a readable size on small maps. */
  const [unit, setUnit] = useState(1);
  useEffect(() => {
    const el = svg.current!;
    const observer = new ResizeObserver(() =>
      setUnit(Math.max(W / Math.max(1, el.clientWidth), H / Math.max(1, el.clientHeight))),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const shapes = useMemo(() => new Map(regions.map((r) => [r.id, path(r.geometry) ?? ""])), [regions]);
  const hovered = regions.find((r) => r.id === hover);
  const interactive = Boolean(onRegionClick || onMapClick);

  const clamp = (k: number, x: number, y: number) => ({
    k,
    x: Math.min(0, Math.max(W * (1 - k), x)),
    y: Math.min(0, Math.max(H * (1 - k), y)),
  });
  const zoom = (factor: number) =>
    setView((v) => {
      const k = Math.min(6, Math.max(1, v.k * factor));
      return clamp(k, W / 2 - ((W / 2 - v.x) / v.k) * k, H / 2 - ((H / 2 - v.y) / v.k) * k);
    });
  /** SVG units per screen pixel. */
  const scale = () => W / Math.max(1, svg.current!.getScreenCTM()!.a * W);

  function move(e: PointerEvent) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (!drag.current.moved && Math.hypot(dx, dy) < 5) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: true };
    const s = scale();
    setView((v) => clamp(v.k, v.x + dx * s, v.y + dy * s));
  }
  function click(e: React.MouseEvent) {
    const moved = drag.current?.moved;
    drag.current = null;
    if (moved) return;
    if (onMapClick) {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
      const at = projection.invert?.([(p.x - view.x) / view.k, (p.y - view.y) / view.k]);
      if (at) onMapClick([Math.round(at[0] * 1e4) / 1e4, Math.round(at[1] * 1e4) / 1e4]);
      return;
    }
    const id = (e.target as Element).getAttribute("data-region");
    if (id) onRegionClick?.(id);
  }

  return (
    <>
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={label}
        className={`size-full overflow-visible select-none ${view.k > 1 ? "touch-none" : "touch-pan-y"} ${interactive ? "cursor-pointer" : ""}`}
        onPointerDown={(e) => (drag.current = { x: e.clientX, y: e.clientY, moved: false })}
        onPointerMove={(e) => {
          move(e);
          if (!drag.current?.moved) setHover((e.target as Element).getAttribute("data-region"));
        }}
        onPointerLeave={() => {
          setHover(null);
          drag.current = null;
        }}
        onClick={click}
      >
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {counties.map((c) => (
            <path
              key={c.id}
              d={c.d}
              fill="#f7f9fc"
              stroke="#c9d3e2"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {regions.map((r) => (
            <path
              key={r.id}
              data-region={r.id}
              d={shapes.get(r.id)}
              fill={r.fill ?? "transparent"}
              stroke={
                r.id === hover ? "#0a1730" : !r.fill || r.fill === mapColors.idle ? "#dde4ee" : "#ffffff"
              }
              strokeOpacity={r.id === hover ? 1 : 0.85}
              strokeWidth={r.id === hover ? 1.75 : 0.75}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {counties
            .filter((c) => c.core)
            .map((c) => (
              <path
                key={c.id}
                d={c.d}
                fill="none"
                stroke="#47587a"
                strokeWidth={1.4}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            ))}
          {circles.map((c) => {
            const ring = geoCircle()
              .center(c.center)
              .radius(c.radiusMiles / MILES_PER_DEGREE)();
            const at = projection(c.center)!;
            return (
              <g key={c.id} pointerEvents="none">
                <path
                  d={path(ring) ?? ""}
                  fill={c.color}
                  fillOpacity={0.16}
                  stroke={c.color}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={at[0]}
                  cy={at[1]}
                  r={5 / view.k}
                  fill={c.color}
                  stroke="#fff"
                  strokeWidth={2 / view.k}
                />
              </g>
            );
          })}
          {counties
            .filter((c) => c.core || unit < 1.7)
            .map((c) => (
              <text
                key={c.id}
                x={c.at[0]}
                y={c.at[1]}
                fontSize={((c.core ? 13 : 11.5) * unit) / view.k}
                fontWeight={650}
                textAnchor="middle"
                fill={c.core ? "#0a1730" : "#5d6b82"}
                stroke="#fff"
                strokeWidth={(3 * unit) / view.k}
                strokeOpacity={0.8}
                paintOrder="stroke"
                pointerEvents="none"
              >
                {c.name}
              </text>
            ))}
        </g>
      </svg>
      {hovered && (
        <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-navy-950 px-3 py-1.5 text-[0.8125rem] text-white shadow-raised">
          <span className="font-semibold">{hovered.name}</span>
          {hovered.detail && <span className="text-navy-200"> · {hovered.detail}</span>}
        </div>
      )}
      <div className="absolute top-3 right-3 flex flex-col gap-1">
        <Button variant="secondary" size="icon" aria-label="Zoom in" onClick={() => zoom(1.6)}>
          <Plus />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Zoom out"
          disabled={view.k <= 1}
          onClick={() => zoom(1 / 1.6)}
        >
          <Minus />
        </Button>
      </div>
      <p className="pointer-events-none absolute right-2 bottom-1.5 rounded bg-white/80 px-1.5 text-[0.6875rem] text-ink-2">
        County lines: US Census. ZIP areas are approximate.
      </p>
    </>
  );
}
