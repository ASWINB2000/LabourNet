import type { LatLng } from "./distance";

const BASE = "https://photon.komoot.io";

/** Search bias: central Kochi. */
export const KOCHI: LatLng = { lat: 9.99, lng: 76.3 };

export interface Place {
  id: string;
  name: string;
  /** "name, locality, city" */
  label: string;
  /** Second line for result lists: locality, city, state */
  detail: string;
  lat: number;
  lng: number;
}

interface PhotonProps {
  osm_id?: number;
  osm_type?: string;
  name?: string;
  housenumber?: string;
  street?: string;
  district?: string;
  locality?: string;
  city?: string;
  county?: string;
  state?: string;
  postcode?: string;
}
interface PhotonFeature {
  properties: PhotonProps;
  geometry: { coordinates: [number, number] };
}

const uniq = (parts: (string | undefined)[]) => {
  const out: string[] = [];
  for (const p of parts) {
    const t = p?.trim();
    if (t && !out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
};

function toPlace(f: PhotonFeature): Place {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  const locality = p.locality ?? p.district;
  const city = p.city ?? p.county;
  const street = p.housenumber ? `${p.housenumber} ${p.street ?? ""}`.trim() : undefined;
  const head = p.name ?? street ?? p.street ?? locality;
  const label = uniq([head, head === locality ? undefined : locality, city]).slice(0, 3);
  const detail = uniq([p.name ? p.street : undefined, head === locality ? undefined : locality, city, p.state]);
  return {
    id: `${p.osm_type ?? "x"}${p.osm_id ?? `${lat},${lng}`}`,
    name: head ?? "Dropped pin",
    label: label.join(", ") || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    detail: detail.filter((d) => d !== head).join(", "),
    lat,
    lng,
  };
}

const TIMEOUT_MS = 10_000;

/** GET JSON with a timeout; the caller's signal still cancels it (reported as an AbortError). */
async function getJson(url: string, signal?: AbortSignal): Promise<{ features?: PhotonFeature[] }> {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort(signal?.reason);
  if (signal?.aborted) onAbort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => ctrl.abort(new Error("Photon timed out")), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`Photon ${res.status}`);
    return await res.json();
  } catch (e) {
    // A timeout is not a user cancel: surface it as a normal error.
    if (!signal?.aborted && (e as Error)?.name === "AbortError") throw new Error("Photon timed out");
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Autocomplete search with a Kochi bias. Pass an AbortSignal to cancel stale requests. */
export async function searchPlaces(q: string, signal?: AbortSignal, bias: LatLng = KOCHI): Promise<Place[]> {
  const url = `${BASE}/api/?q=${encodeURIComponent(q)}&lat=${bias.lat}&lon=${bias.lng}&limit=5&lang=en`;
  const data = await getJson(url, signal);
  const seen = new Set<string>();
  return (data.features ?? []).map(toPlace).filter((p) => (seen.has(p.label) ? false : (seen.add(p.label), true)));
}

/** Reverse geocode a coordinate to the nearest named place. */
export async function reversePlace(p: LatLng, signal?: AbortSignal): Promise<Place | null> {
  const data = await getJson(`${BASE}/reverse?lat=${p.lat}&lon=${p.lng}&lang=en`, signal);
  const f = data.features?.[0];
  return f ? toPlace(f) : null;
}
