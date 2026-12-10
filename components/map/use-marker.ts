"use client";

import { useEffect, useState } from "react";
import type { PositionAnchor } from "maplibre-gl";
import { useMapContext } from "./map-context";

/**
 * Creates a maplibre Marker whose element React renders into with a portal.
 * Only ever called inside <MapView>, which is client-only, so `document` exists.
 */
export function useMarker({
  lat,
  lng,
  anchor = "center",
  zIndex,
  pointerEvents = true,
  offset,
}: {
  lat: number;
  lng: number;
  anchor?: PositionAnchor;
  zIndex?: number;
  pointerEvents?: boolean;
  /** Pixel offset from the anchored position (used to fan out colliding markers) */
  offset?: [number, number];
}): HTMLDivElement {
  const { map, maplibregl } = useMapContext();
  const [el] = useState(() => document.createElement("div"));
  const [marker] = useState(() => new maplibregl.Marker({ element: el, anchor }).setLngLat([lng, lat]));

  useEffect(() => {
    marker.addTo(map);
    return () => {
      marker.remove();
    };
  }, [marker, map]);

  useEffect(() => {
    marker.setLngLat([lng, lat]);
  }, [marker, lat, lng]);

  const dx = offset?.[0] ?? 0;
  const dy = offset?.[1] ?? 0;
  useEffect(() => {
    marker.setOffset([dx, dy]);
  }, [marker, dx, dy]);

  useEffect(() => {
    const style = marker.getElement().style;
    style.zIndex = zIndex === undefined ? "" : String(zIndex);
    style.pointerEvents = pointerEvents ? "" : "none";
  }, [marker, zIndex, pointerEvents]);

  return el;
}
