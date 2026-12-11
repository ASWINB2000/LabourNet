"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Crosshair, LocateFixed, MapPin } from "lucide-react";
import { createTeamAction } from "@/app/actions/onboarding";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Stepper } from "@/components/ui/stepper";
import { TextField } from "@/components/ui/text-field";
import { TradeGrid } from "@/components/domain/trade-tile";
import { SitePicker, type SitePickerResult } from "@/components/map/site-picker";
import { reversePlace } from "@/lib/geo/photon";
import type { TradeSlug } from "@/lib/types";

const KOCHI = { lat: 10.0159, lng: 76.3419 };

interface Base {
  lat: number;
  lng: number;
  area: string;
}

export function TeamOnboarding({ defaultName }: { defaultName?: string }) {
  const router = useRouter();
  const [leadName, setLeadName] = useState(defaultName ?? "");
  const [name, setName] = useState("");
  const [trades, setTrades] = useState<TradeSlug[]>([]);
  const [crewSize, setCrewSize] = useState(5);
  const [base, setBase] = useState<Base | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const useMyLocation = () => {
    setGeoError(undefined);
    if (!("geolocation" in navigator)) return setGeoError("Location is not available on this device. Pick on the map instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        let area = "Current location";
        try {
          const place = await reversePlace(p);
          if (place) area = place.detail?.split(", ")[0] || place.name;
        } catch {
          // keep the generic label
        }
        setBase({ ...p, area });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setGeoError(err.code === 1 ? "Location permission is off. Allow it, or pick on the map." : "Could not get your location. Pick on the map instead.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60_000 },
    );
  };

  const fromPicker = (r: SitePickerResult) => {
    const parts = r.address.split(", ");
    setBase({ lat: r.lat, lng: r.lng, area: parts[1] || parts[0] || "Kochi" });
    setPickerOpen(false);
  };

  const toggle = (slug: TradeSlug) => setTrades((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [...t, slug]));
  const ready = leadName.trim().length >= 2 && name.trim().length >= 2 && trades.length > 0 && !!base;

  const submit = () => {
    if (!base) return;
    setError(undefined);
    start(async () => {
      const res = await createTeamAction({ leadName, name, trades, baseLat: base.lat, baseLng: base.lng, baseArea: base.area, crewSize });
      if (!res.ok) return setError(res.error);
      router.replace(res.data.to);
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) submit();
      }}
      className="space-y-7"
    >
      <div className="space-y-5">
        <TextField label="Your name" name="leadName" autoComplete="name" value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Rafiq Sheikh" />
        <TextField label="Team name" name="teamName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rafiq's Masonry Crew" />
      </div>

      <section>
        <h2 className="mb-2 px-1 text-footnote font-medium uppercase tracking-wide text-label-2">Trades your team does</h2>
        <TradeGrid onSelect={(t) => toggle(t.id)} selected={trades} className="sm:grid-cols-3 lg:grid-cols-3" />
      </section>

      <section>
        <h2 className="mb-2 px-1 text-footnote font-medium uppercase tracking-wide text-label-2">Where is your team based?</h2>
        <Card className="space-y-3 p-4">
          {base ? (
            <div className="flex items-center gap-3" data-testid="team-base">
              <span className="grid size-10 place-items-center rounded-full bg-teal-tint text-teal-ink">
                <Check className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-body font-medium">{base.area}</div>
                <div className="text-footnote text-label-2">Jobs are sorted by distance from here.</div>
              </div>
            </div>
          ) : (
            <p className="text-subhead text-label-2">We show jobs closest to your base first.</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="tinted" size="sm" onClick={useMyLocation} loading={locating} leading={<LocateFixed className="size-4" aria-hidden />}>
              Use my location
            </Button>
            <Button type="button" variant="gray" size="sm" onClick={() => setPickerOpen(true)} leading={<MapPin className="size-4" aria-hidden />}>
              Pick on map
            </Button>
          </div>
          {geoError && <p role="alert" className="text-footnote text-danger-ink">{geoError}</p>}
        </Card>
      </section>

      <Card className="flex items-center justify-between p-4">
        <div>
          <div className="flex items-center gap-1.5 text-body font-medium">
            <Crosshair className="size-4 text-label-2" aria-hidden /> Usual crew size
          </div>
          <div className="text-footnote text-label-2">Workers you can bring to a job. Add them in Team.</div>
        </div>
        <Stepper label="crew size" value={crewSize} min={1} max={100} onChange={setCrewSize} />
      </Card>

      {error && <p role="alert" className="px-1 text-footnote text-danger-ink">{error}</p>}
      <Button type="submit" fullWidth size="lg" loading={pending} disabled={!ready}>
        Create team
      </Button>

      <BottomSheet open={pickerOpen} onOpenChange={setPickerOpen} title="Team base" snaps={["full"]} defaultSnap="full" desktop="modal" className="overflow-hidden">
        {pickerOpen && <SitePicker initial={base ?? KOCHI} initialRadiusM={200} confirmLabel="Use this base" onConfirm={fromPicker} />}
      </BottomSheet>
    </form>
  );
}
