"use client";

import { useMapContext } from "./map-context";
import { PriceMarker } from "./price-marker";
import { useDeclutter } from "./use-declutter";

export interface PriceMarkerItem {
  id: string;
  lat: number;
  lng: number;
  label: string;
  ariaLabel?: string;
}

/** All price pills of a map. Pills that would overlap at the current zoom are fanned apart. */
export function PriceMarkerLayer({
  items,
  selectedId,
  hoverId,
  onSelect,
}: {
  items: PriceMarkerItem[];
  selectedId?: string | null;
  hoverId?: string | null;
  onSelect: (id: string) => void;
}) {
  const { map } = useMapContext();
  const offsets = useDeclutter(map, items);
  return (
    <>
      {items.map((it) => (
        <PriceMarker
          key={it.id}
          lat={it.lat}
          lng={it.lng}
          label={it.label}
          ariaLabel={it.ariaLabel}
          selected={selectedId === it.id}
          highlighted={hoverId === it.id}
          offset={offsets.get(it.id)}
          onSelect={() => onSelect(it.id)}
        />
      ))}
    </>
  );
}
