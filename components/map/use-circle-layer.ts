"use client";

import { useEffect } from "react";
import type { GeoJSONSource } from "maplibre-gl";
import { circleFeature } from "@/lib/geo/circle";
import { useMapContext } from "./map-context";

export interface CircleStyle {
  fillColor: string;
  fillOpacity: number;
  lineColor: string;
  lineOpacity?: number;
  lineWidth?: number;
  dash?: number[];
}

/**
 * A translucent GeoJSON circle (fill + outline) kept under the first label layer.
 * Layers are re-added after every style reload (light/dark switch).
 */
export function useCircleLayer(
  id: string,
  center: { lat: number; lng: number },
  radiusM: number,
  style: CircleStyle,
) {
  const { map, styleVersion } = useMapContext();
  const { lat, lng } = center;
  const { fillColor, fillOpacity, lineColor, lineOpacity = 1, lineWidth = 2, dash } = style;
  const dashKey = dash?.join(",");

  useEffect(() => {
    const data = circleFeature({ lat, lng }, radiusM);
    const src = map.getSource(id) as GeoJSONSource | undefined;
    if (src) {
      src.setData(data);
    } else {
      map.addSource(id, { type: "geojson", data });
    }
    const before = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
    if (!map.getLayer(`${id}-fill`)) {
      map.addLayer({ id: `${id}-fill`, type: "fill", source: id, paint: { "fill-color": fillColor, "fill-opacity": fillOpacity } }, before);
    }
    if (!map.getLayer(`${id}-line`)) {
      map.addLayer(
        {
          id: `${id}-line`,
          type: "line",
          source: id,
          layout: { "line-join": "round" },
          paint: {
            "line-color": lineColor,
            "line-opacity": lineOpacity,
            "line-width": lineWidth,
            ...(dash ? { "line-dasharray": dash } : {}),
          },
        },
        before,
      );
    }
    map.setPaintProperty(`${id}-fill`, "fill-color", fillColor);
    map.setPaintProperty(`${id}-fill`, "fill-opacity", fillOpacity);
    map.setPaintProperty(`${id}-line`, "line-color", lineColor);
    map.setPaintProperty(`${id}-line`, "line-opacity", lineOpacity);
    map.setPaintProperty(`${id}-line`, "line-width", lineWidth);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dash is tracked through dashKey
  }, [map, styleVersion, id, lat, lng, radiusM, fillColor, fillOpacity, lineColor, lineOpacity, lineWidth, dashKey]);

  useEffect(() => {
    return () => {
      try {
        if (map.getLayer(`${id}-line`)) map.removeLayer(`${id}-line`);
        if (map.getLayer(`${id}-fill`)) map.removeLayer(`${id}-fill`);
        if (map.getSource(id)) map.removeSource(id);
      } catch {
        /* map already destroyed */
      }
    };
  }, [map, id, styleVersion]);
}
