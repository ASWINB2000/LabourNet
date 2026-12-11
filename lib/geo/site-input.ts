import type { SiteInput } from "@/lib/validation";

/** Turns a SitePicker result ("Skyline Towers, Kakkanad, Kochi") into the fields a Site needs. */
export function siteInputFromPicker(r: { address: string; lat: number; lng: number; radiusM: number }): SiteInput {
  const [first, second] = r.address.split(", ");
  return {
    name: (first || "New site").slice(0, 120),
    area: (second || first || "Kochi").slice(0, 80),
    address: r.address.slice(0, 300),
    lat: r.lat,
    lng: r.lng,
    radiusM: r.radiusM,
  };
}
