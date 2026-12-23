"use client";
import "mapbox-gl/dist/mapbox-gl.css";
import { geoCircle } from "d3-geo";
import type { FeatureCollection } from "geojson";
import mapboxgl, { type GeoJSONSource } from "mapbox-gl";
import { useEffect, useRef, useState } from "react";
import type { MapViewProps } from "./types";

interface Props extends MapViewProps {
  token: string;
  onError: () => void;
}
const empty: FeatureCollection = { type: "FeatureCollection", features: [] };

/** Same props as the SVG map. Needs a public token; see docs/INTEGRATIONS.md. */
export default function MapboxMap({
  token,
  onError,
  label,
  regions,
  circles = [],
  onRegionClick,
  onMapClick,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const callbacks = useRef({ onRegionClick, onMapClick, onError });
  useEffect(() => {
    callbacks.current = { onRegionClick, onMapClick, onError };
  });

  useEffect(() => {
    let loaded = false;
    let m: mapboxgl.Map;
    try {
      m = new mapboxgl.Map({
        accessToken: token,
        container: container.current!,
        style: "mapbox://styles/mapbox/light-v11",
        center: [-96.97, 32.98],
        zoom: 8.1,
        cooperativeGestures: true,
      });
    } catch {
      callbacks.current.onError(); // No WebGL
      return;
    }
    map.current = m;
    m.getCanvas().setAttribute("aria-label", label);
    m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false });
    m.on("load", () => {
      loaded = true;
      m.addSource("regions", { type: "geojson", data: empty });
      m.addSource("circles", { type: "geojson", data: empty });
      m.addLayer({
        id: "regions-fill",
        type: "fill",
        source: "regions",
        paint: { "fill-color": ["get", "fill"], "fill-opacity": ["get", "opacity"] },
      });
      m.addLayer({
        id: "regions-line",
        type: "line",
        source: "regions",
        paint: { "line-color": "#47587a", "line-width": 0.6 },
      });
      m.addLayer({
        id: "circles-fill",
        type: "fill",
        source: "circles",
        paint: { "fill-color": ["get", "color"], "fill-opacity": 0.16 },
      });
      m.addLayer({
        id: "circles-line",
        type: "line",
        source: "circles",
        paint: { "line-color": ["get", "color"], "line-width": 2 },
      });
      setReady(true);
    });
    m.on("error", () => {
      if (!loaded) callbacks.current.onError(); // Bad token, blocked network
    });
    m.on("click", (e) => {
      if (callbacks.current.onMapClick) return callbacks.current.onMapClick([e.lngLat.lng, e.lngLat.lat]);
      const id: unknown =
        m.getLayer("regions-fill") &&
        m.queryRenderedFeatures(e.point, { layers: ["regions-fill"] })[0]?.properties?.id;
      if (typeof id === "string") callbacks.current.onRegionClick?.(id);
    });
    m.on("mousemove", "regions-fill", (e) => {
      const p = e.features?.[0]?.properties;
      if (p) popup.setLngLat(e.lngLat).setText([p.name, p.detail].filter(Boolean).join(" · ")).addTo(m);
    });
    m.on("mouseleave", "regions-fill", () => popup.remove());
    return () => {
      setReady(false);
      m.remove();
    };
  }, [token, label]);

  useEffect(() => {
    if (!ready || !map.current) return;
    map.current.getSource<GeoJSONSource>("regions")?.setData({
      type: "FeatureCollection",
      features: regions.map((r) => ({
        type: "Feature",
        geometry: r.geometry,
        properties: {
          id: r.id,
          name: r.name,
          detail: r.detail ?? "",
          fill: r.fill ?? "#ffffff",
          opacity: r.fill ? 0.6 : 0.01,
        },
      })),
    });
    map.current.getSource<GeoJSONSource>("circles")?.setData({
      type: "FeatureCollection",
      features: circles.map((c) => ({
        type: "Feature",
        geometry: geoCircle()
          .center(c.center)
          .radius(c.radiusMiles / 69.09)(),
        properties: { color: c.color },
      })),
    });
  }, [ready, regions, circles]);

  return <div ref={container} className="size-full" />;
}
