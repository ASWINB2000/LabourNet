"use client";

import { useEffect, useState } from "react";
import { searchPlaces, type Place } from "./photon";

export interface PlaceSearchState {
  results: Place[];
  loading: boolean;
  error: boolean;
}

/** Debounced (300 ms) Photon autocomplete. In-flight requests are aborted when the query changes. */
export function usePlaceSearch(query: string, delay = 300): PlaceSearchState {
  const q = query.trim();
  const active = q.length >= 2;
  const [state, setState] = useState<{ q: string; results: Place[]; error: boolean } | null>(null);

  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      searchPlaces(q, ctrl.signal)
        .then((results) => setState({ q, results, error: false }))
        .catch((e) => {
          if (e?.name !== "AbortError") setState({ q, results: [], error: true });
        });
    }, delay);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [q, active, delay]);

  if (!active) return { results: [], loading: false, error: false };
  const fresh = state?.q === q;
  return {
    results: fresh ? state.results : (state?.results ?? []),
    loading: !fresh,
    error: fresh ? state.error : false,
  };
}
