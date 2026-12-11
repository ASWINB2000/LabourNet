import type { Map as MapLibreMap } from "maplibre-gl";
import type { ReactNode } from "react";
import type { LatLng } from "@/lib/geo/distance";

export interface MapViewProps {
  /** Initial centre. Changing it later flies (or jumps, with reduced motion) to the new point. */
  center: LatLng;
  zoom?: number;
  /** false = static preview: no gestures, for small card thumbnails. */
  interactive?: boolean;
  /** Require two fingers / ctrl+scroll. Use when the map sits inside a scrolling page. */
  cooperativeGestures?: boolean;
  /** Sizing and rounded corners: pass height and `rounded-*` classes. */
  className?: string;
  /** Accessible name */
  label?: string;
  /** Called once the style has loaded. */
  onReady?: (map: MapLibreMap) => void;
  /** Shown when WebGL is unavailable or the style cannot be fetched (defaults to <StaticMap/>). */
  fallback?: ReactNode;
  /** Markers, layers and controls. Rendered once the map is ready. */
  children?: ReactNode;
}
