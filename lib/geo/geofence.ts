import { haversineM, type LatLng } from "./distance";

/** Largest GPS error (metres) we accept for a check-in; worse fixes are rejected as unreliable. */
export const MAX_ACCURACY_M = 150;

export type GeofenceResult =
  | { ok: true; distanceM: number }
  | { ok: false; reason: "inaccurate" | "outside"; distanceM: number };

/**
 * Server-side presence rule. The client only reports a position; whether it counts is decided here:
 * accuracy must be at most 150 m, and the position must lie within the site's radius.
 */
export function checkGeofence(pos: LatLng & { accuracyM: number }, site: LatLng & { radiusM: number }): GeofenceResult {
  const distanceM = haversineM(pos, site);
  if (!(pos.accuracyM <= MAX_ACCURACY_M)) return { ok: false, reason: "inaccurate", distanceM };
  if (distanceM > site.radiusM) return { ok: false, reason: "outside", distanceM };
  return { ok: true, distanceM };
}

export const insideGeofence = (pos: LatLng, site: LatLng & { radiusM: number }) => haversineM(pos, site) <= site.radiusM;
