import { offsetM, type LatLng } from "./distance";

export type CircleFeature = GeoJSON.Feature<GeoJSON.Polygon>;

/** A closed ring approximating a circle of `radiusM` metres around `center` (no turf needed). */
export function circleRing(center: LatLng, radiusM: number, steps = 64): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    const p = offsetM(center, Math.cos(t) * radiusM, Math.sin(t) * radiusM);
    ring.push([p.lng, p.lat]);
  }
  ring.push(ring[0]);
  return ring;
}

export function circleFeature(center: LatLng, radiusM: number, steps = 64): CircleFeature {
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [circleRing(center, radiusM, steps)] },
  };
}

/** Four extreme points of the circle, handy for fitBounds. */
export function circleExtent(center: LatLng, radiusM: number): LatLng[] {
  return [
    offsetM(center, radiusM, 0),
    offsetM(center, -radiusM, 0),
    offsetM(center, 0, radiusM),
    offsetM(center, 0, -radiusM),
  ];
}
