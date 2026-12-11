import { describe, expect, it } from "vitest";
import { haversineM } from "@/lib/geo/distance";
import { checkGeofence, insideGeofence, MAX_ACCURACY_M } from "@/lib/geo/geofence";
import { offsetM } from "@/lib/geo/distance";

const site = { lat: 10.0089, lng: 76.3487, radiusM: 200 };

describe("haversine", () => {
  it("is zero for the same point", () => expect(haversineM(site, site)).toBe(0));
  it("matches a known distance (Kochi Fort to Kakkanad is roughly 14 km)", () => {
    const d = haversineM({ lat: 9.9658, lng: 76.2421 }, { lat: 10.0089, lng: 76.3487 });
    expect(d).toBeGreaterThan(12_000);
    expect(d).toBeLessThan(16_000);
  });
  it("is symmetric", () => {
    const a = { lat: 9.97, lng: 76.28 };
    const b = { lat: 10.02, lng: 76.33 };
    expect(haversineM(a, b)).toBeCloseTo(haversineM(b, a), 6);
  });
  it("one degree of latitude is about 111 km", () => {
    expect(haversineM({ lat: 10, lng: 76 }, { lat: 11, lng: 76 }) / 1000).toBeCloseTo(111.2, 0);
  });
});

describe("geofence", () => {
  it("accepts a fix inside the radius with good accuracy", () => {
    expect(checkGeofence({ ...offsetM(site, 50, 50), accuracyM: 20 }, site).ok).toBe(true);
  });
  it("rejects a fix outside the radius", () => {
    const r = checkGeofence({ ...offsetM(site, 400, 0), accuracyM: 10 }, site);
    expect(r).toMatchObject({ ok: false, reason: "outside" });
  });
  it("rejects accuracy worse than 150 m even when inside", () => {
    const r = checkGeofence({ ...site, accuracyM: MAX_ACCURACY_M + 1 }, site);
    expect(r).toMatchObject({ ok: false, reason: "inaccurate" });
    expect(checkGeofence({ ...site, accuracyM: MAX_ACCURACY_M }, site).ok).toBe(true);
  });
  it("rejects NaN accuracy", () => {
    expect(checkGeofence({ ...site, accuracyM: Number.NaN }, site).ok).toBe(false);
  });
  it("treats the boundary as inside", () => {
    const edge = offsetM(site, 0, 199);
    expect(insideGeofence(edge, site)).toBe(true);
    expect(insideGeofence(offsetM(site, 0, 205), site)).toBe(false);
  });
});
