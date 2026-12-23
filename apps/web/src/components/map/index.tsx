"use client";
import { Skeleton, cn } from "@ctv/ui";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { MapViewProps } from "./types";

const loading = () => <Skeleton className="size-full rounded-none" />;
const SvgMap = dynamic(() => import("./svg-map"), { ssr: false, loading });
const MapboxMap = dynamic(() => import("./mapbox-map"), { ssr: false, loading });
const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

/** Mapbox when a token exists, a self-contained SVG map otherwise or if Mapbox fails. */
export function MapView({ className, ...props }: MapViewProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={cn("relative overflow-hidden bg-[#eef2f8]", className)}>
      {token && !failed ? (
        <MapboxMap {...props} token={token} onError={() => setFailed(true)} />
      ) : (
        <SvgMap {...props} />
      )}
    </div>
  );
}
