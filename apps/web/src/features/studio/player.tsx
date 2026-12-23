"use client";
import type { Asset } from "@ctv/contracts";
import { Button, cn } from "@ctv/ui";
import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drawFrame, sceneAt, totalDuration, type MediaMap, type RenderableCreative } from "./render";

/** Loads the photos, clips and logo a commercial refers to. Returns a new map as each one becomes ready. */
export function useMedia(creative: RenderableCreative, assets: Asset[]): MediaMap {
  const [media, setMedia] = useState<MediaMap>(new Map());
  const wanted = [
    ...new Set(
      [creative.logoAssetId, ...creative.scenes.map((s) => s.assetId)].filter((x): x is string => Boolean(x)),
    ),
  ]
    .sort()
    .join();
  useEffect(() => {
    let live = true;
    for (const id of wanted.split(",").filter(Boolean)) {
      const asset = assets.find((a) => a.id === id);
      if (!asset?.url) continue;
      const done = (el: HTMLImageElement | HTMLVideoElement) =>
        live && setMedia((m) => (m.has(id) ? m : new Map(m).set(id, el)));
      if (asset.kind === "video") {
        const v = Object.assign(document.createElement("video"), {
          muted: true,
          loop: true,
          playsInline: true,
          crossOrigin: "anonymous",
          src: asset.url,
        });
        v.onloadeddata = () => {
          void v.play().catch(() => {});
          done(v);
        };
      } else {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => done(img);
        img.src = asset.url;
      }
    }
    return () => {
      live = false;
    };
  }, [wanted, assets]);
  return media;
}

function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all([
      document.fonts.load('780 70px "Archivo Variable"'),
      document.fonts.load('550 38px "Archivo Variable"'),
    ]).finally(() => setReady(true));
  }, []);
  return ready;
}

const none: Asset[] = [];
interface FrameProps {
  creative: RenderableCreative;
  assets?: Asset[];
  /** Seconds into the commercial. Defaults to a moment after the first caption appears. */
  time?: number;
  className?: string;
  label?: string;
}
/** A still image of one moment. */
export function CommercialFrame({ creative, assets = none, time = 1.6, className, label }: FrameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const media = useMedia(creative, assets);
  const fonts = useFontsReady();
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (c) drawFrame(c, creative, time, media);
  }, [creative, time, media, fonts]);
  return (
    <canvas
      ref={canvas}
      width={640}
      height={360}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("aspect-video w-full rounded-lg bg-navy-900", className)}
    />
  );
}

export interface Playback {
  time: number;
  playing: boolean;
  duration: number;
  seek: (t: number) => void;
  toggle: () => void;
}
export function usePlayback(duration: number): Playback {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTime((t) => Math.min(duration, t + dt));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);
  const ended = time >= duration;
  const isPlaying = playing && !ended;
  const seek = useCallback((t: number) => setTime(Math.max(0, Math.min(duration, t))), [duration]);
  const toggle = useCallback(() => {
    if (ended) setTime(0);
    setPlaying(!isPlaying);
  }, [ended, isPlaying]);
  return { time: Math.min(time, duration), playing: isPlaying, duration, seek, toggle };
}

const clock = (s: number) => `0:${String(Math.floor(s)).padStart(2, "0")}`;
interface PlayerProps {
  creative: RenderableCreative;
  assets?: Asset[];
  playback: Playback;
  className?: string;
  extra?: React.ReactNode;
  tone?: "light" | "navy";
}
export function CommercialPlayer({
  creative,
  assets = none,
  playback,
  className,
  extra,
  tone = "light",
}: PlayerProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const media = useMedia(creative, assets);
  const fonts = useFontsReady();
  const { time, playing, duration, seek, toggle } = playback;
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    // A paused scene start would be mid-fade; nudge so the still is readable.
    const { local } = sceneAt(creative.scenes, time);
    if (c) drawFrame(c, creative, !playing && local < 0.7 ? time + (0.7 - local) : time, media);
  }, [creative, time, playing, media, fonts]);
  const { index } = sceneAt(creative.scenes, time);
  const scene = creative.scenes[index];
  return (
    <div className={className}>
      <canvas
        ref={canvas}
        width={1280}
        height={720}
        role="img"
        aria-label={
          scene
            ? `Scene ${index + 1} of ${creative.scenes.length}, ${scene.label}. On screen: ${scene.headline} ${scene.subline}`
            : "Empty commercial"
        }
        className="aspect-video w-full rounded-lg bg-navy-900"
      />
      <div className="mt-3 flex items-center gap-3">
        <Button
          size="icon"
          aria-label={playing ? "Pause" : "Play"}
          onClick={toggle}
          disabled={!creative.scenes.length}
        >
          {playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
        </Button>
        <input
          type="range"
          aria-label="Position in commercial"
          aria-valuetext={`${clock(time)} of ${clock(duration)}`}
          min={0}
          max={duration}
          step={0.1}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          className="h-6 min-w-0 flex-1 cursor-pointer accent-brand"
        />
        <span
          className={cn("text-[0.8125rem] tabular-nums", tone === "navy" ? "text-navy-200" : "text-ink-3")}
        >
          {clock(time)} / {clock(duration)}
        </span>
        {extra}
      </div>
    </div>
  );
}

/** Self-contained player for reviews and dialogs. */
export function SimplePlayer({
  creative,
  assets,
  className,
}: {
  creative: RenderableCreative & { videoAssetId?: string | null };
  assets?: Asset[];
  className?: string;
}) {
  const duration = useMemo(() => totalDuration(creative.scenes), [creative.scenes]);
  const playback = usePlayback(duration);
  if (creative.videoAssetId)
    return (
      <UploadedVideo asset={assets?.find((a) => a.id === creative.videoAssetId)} className={className} />
    );
  return <CommercialPlayer creative={creative} assets={assets} playback={playback} className={className} />;
}

export function UploadedVideo({ asset, className }: { asset?: Asset; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!asset || failed)
    return (
      <div
        className={cn(
          "grid aspect-video place-items-center rounded-lg bg-navy-900 px-6 text-center text-sm text-navy-200",
          className,
        )}
      >
        This demo keeps uploaded videos only until you close or refresh the tab.
      </div>
    );

  return (
    <video
      src={asset.url}
      controls
      playsInline
      onError={() => setFailed(true)}
      className={cn("aspect-video w-full rounded-lg bg-black", className)}
    />
  );
}
