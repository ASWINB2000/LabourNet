export interface LatLng {
  lat: number;
  lng: number;
}

const R = 6371008.8; // mean Earth radius in metres

const rad = (d: number) => (d * Math.PI) / 180;

/** Straight-line (great-circle) distance in metres. No routing service involved. */
export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const haversineKm = (a: LatLng, b: LatLng) => haversineM(a, b) / 1000;

/** "38 m", "1.2 km", "14 km" */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 5) * 5 || Math.round(m)} m`;
  const km = m / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

/** Offset a point by metres north / east (small distances only). */
export function offsetM(p: LatLng, northM: number, eastM: number): LatLng {
  return {
    lat: p.lat + northM / 111_320,
    lng: p.lng + eastM / (111_320 * Math.cos(rad(p.lat))),
  };
}
