"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "starting" | "ready" | "denied" | "unavailable" | "error";

/** Front camera for the face screens. The stream is stopped when `active` turns false or the screen unmounts. */
export function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    const video = videoRef.current;
    const set = (s: CameraStatus) => !cancelled && setStatus(s);
    if (!navigator.mediaDevices?.getUserMedia) {
      const t = window.setTimeout(() => set("unavailable"), 0);
      return () => {
        cancelled = true;
        window.clearTimeout(t);
      };
    }
    set("starting");
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = videoRef.current;
        if (!v) return set("error");
        v.srcObject = s;
        v.muted = true;
        v.playsInline = true;
        await v.play().catch(() => undefined);
        set("ready");
      })
      .catch((e: unknown) => {
        const name = e instanceof DOMException ? e.name : "";
        set(name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" || name === "OverconstrainedError" ? "unavailable" : "error");
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
    };
  }, [active, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { videoRef, status, retry };
}
