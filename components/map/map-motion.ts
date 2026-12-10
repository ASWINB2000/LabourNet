import type { CameraOptions, Map as MapLibreMap, PointLike } from "maplibre-gl";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type CameraMove = CameraOptions & { duration?: number; fly?: boolean; offset?: PointLike };

/** Move the camera. Honours prefers-reduced-motion by jumping instead of animating. */
export function moveCamera(map: MapLibreMap, { fly, duration, ...camera }: CameraMove) {
  if (prefersReducedMotion() || duration === 0) {
    map.jumpTo(camera);
  } else if (fly) {
    map.flyTo({ ...camera, duration, essential: false });
  } else {
    map.easeTo({ ...camera, duration: duration ?? 650 });
  }
}
