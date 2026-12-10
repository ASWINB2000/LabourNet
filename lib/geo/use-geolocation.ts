"use client";

import { useCallback, useEffect, useState } from "react";
import type { LatLng } from "./distance";

export type GeoStatus = "pending" | "granted" | "denied" | "unavailable";

export interface GeoFix extends LatLng {
  /** Horizontal accuracy in metres */
  accuracyM: number;
  /** performance.now() when this reading arrived, so callers can tell how old it is */
  receivedAt?: number;
}

/**
 * Live position via navigator.geolocation.watchPosition (high accuracy) while `enabled`.
 * `retry()` restarts the watch, e.g. after the user re-enables permission.
 */
export function useGeolocation(enabled = true) {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [status, setStatus] = useState<GeoStatus>("pending");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    if (!("geolocation" in navigator)) {
      const t = window.setTimeout(() => setStatus("unavailable"), 0);
      return () => window.clearTimeout(t);
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setFix({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: pos.coords.accuracy, receivedAt: performance.now() });
        setStatus("granted");
      },
      (err) => {
        // 1 = PERMISSION_DENIED; timeouts / unavailable keep the last fix and keep watching.
        if (err.code === 1) setStatus("denied");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled, attempt]);

  const retry = useCallback(() => {
    setStatus("pending");
    setAttempt((n) => n + 1);
  }, []);

  return { fix, status, retry };
}
