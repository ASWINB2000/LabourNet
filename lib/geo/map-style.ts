import type { StyleSpecification, LayerSpecification } from "maplibre-gl";

/** OpenFreeMap "positron" is our base: minimal, no POI clutter. We recolour it in code. */
export const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
export const ATTRIBUTION = "© OpenStreetMap contributors · OpenFreeMap";

export type Scheme = "light" | "dark";

interface Palette {
  land: string;
  residential: string;
  park: string;
  wood: string;
  water: string;
  waterLine: string;
  building: string;
  buildingEdge: string;
  road: string;
  roadMinor: string;
  casing: string;
  motorwayCasing: string;
  path: string;
  rail: string;
  railDash: string;
  boundary: string;
  label: string;
  labelStrong: string;
  roadLabel: string;
  waterLabel: string;
  halo: string;
}

export const palettes: Record<Scheme, Palette> = {
  light: {
    land: "#EFECE6",
    residential: "#EAE6DE",
    park: "#DAE5D1",
    wood: "#D3E0CA",
    water: "#B6D6DD",
    waterLine: "#A6CBD4",
    building: "#E4DFD5",
    buildingEdge: "#D8D2C6",
    road: "#FFFFFF",
    roadMinor: "#FFFFFF",
    casing: "#DDD7CB",
    motorwayCasing: "#D0C7B5",
    path: "#DDD6C9",
    rail: "#D6D0C4",
    railDash: "#F6F3EE",
    boundary: "#BDB6A8",
    label: "#6E695F",
    labelStrong: "#3E3A34",
    roadLabel: "#7C776D",
    waterLabel: "#4F8593",
    halo: "#F4F1EB",
  },
  dark: {
    land: "#1C1C1E",
    residential: "#202022",
    park: "#1E2B25",
    wood: "#1C2822",
    water: "#143A45",
    waterLine: "#1A4B58",
    building: "#232326",
    buildingEdge: "#2B2B2F",
    road: "#47474D",
    roadMinor: "#3A3A3F",
    casing: "#262629",
    motorwayCasing: "#2C2C30",
    path: "#313135",
    rail: "#2E2E32",
    railDash: "#1C1C1E",
    boundary: "#4A4A50",
    label: "#A29E96",
    labelStrong: "#D2CEC6",
    roadLabel: "#8E8A83",
    waterLabel: "#6AA3B1",
    halo: "#1C1C1E",
  },
};

/** Add `d` to every numeric output of a top-level zoom interpolate, to make casing lines. */
function widen(expr: unknown, d: number): unknown {
  if (typeof expr === "number") return expr + d;
  if (Array.isArray(expr) && expr[0] === "interpolate") {
    const out = [...expr];
    for (let i = 4; i < out.length; i += 2) out[i] = typeof out[i] === "number" ? (out[i] as number) + d : out[i];
    return out;
  }
  return expr;
}

const HIDE = new Set([
  "highway-shield-non-us",
  "highway-shield-us-interstate",
  "road_shield_us",
  "airport",
  "boundary_3",
  "boundary_disputed",
  "landcover_ice_shelf",
  "landcover_glacier",
]);

/** Recolour the positron style to the LabourNet look (warm-gray land, soft teal water, white roads). */
export function brandStyle(base: StyleSpecification, scheme: Scheme): StyleSpecification {
  const c = palettes[scheme];
  const dark = scheme === "dark";
  const style = structuredClone(base) as StyleSpecification;
  const layers: LayerSpecification[] = [];

  for (const layer of style.layers) {
    const l = layer as LayerSpecification & { paint?: Record<string, unknown>; layout?: Record<string, unknown> };
    const id = l.id;
    l.paint = { ...(l.paint ?? {}) };
    l.layout = { ...(l.layout ?? {}) };
    const paint = l.paint;
    const layout = l.layout;

    if (HIDE.has(id)) {
      layout.visibility = "none";
      layers.push(l);
      continue;
    }

    switch (l.type) {
      case "background":
        paint["background-color"] = c.land;
        break;
      case "fill": {
        if (id === "park") paint["fill-color"] = c.park;
        else if (id === "landcover_wood") paint["fill-color"] = c.wood;
        else if (id === "landuse_residential") paint["fill-color"] = c.residential;
        else if (id === "water") paint["fill-color"] = c.water;
        else if (id === "building") {
          paint["fill-color"] = c.building;
          paint["fill-outline-color"] = c.buildingEdge;
        } else if (id === "aeroway-area") paint["fill-color"] = c.residential;
        else paint["fill-color"] = c.land;
        break;
      }
      case "line": {
        if (id === "waterway") paint["line-color"] = c.waterLine;
        else if (id.startsWith("boundary")) paint["line-color"] = c.boundary;
        else if (id.startsWith("railway")) paint["line-color"] = id.endsWith("dashline") ? c.railDash : c.rail;
        else if (id.startsWith("aeroway")) paint["line-color"] = id.includes("casing") || id.includes("taxiway") ? c.casing : c.road;
        else if (id.includes("subtle")) paint["line-color"] = c.casing;
        else if (id.includes("motorway") && id.includes("casing")) paint["line-color"] = c.motorwayCasing;
        else if (id.includes("casing")) paint["line-color"] = c.casing;
        else if (id === "highway_path") paint["line-color"] = c.path;
        else if (id === "highway_minor") {
          paint["line-color"] = c.roadMinor;
          paint["line-opacity"] = 1;
          // add a subtle casing beneath minor roads
          layers.push({
            ...(structuredClone(l) as LayerSpecification),
            id: "highway_minor_casing",
            paint: {
              "line-color": c.casing,
              "line-opacity": 1,
              "line-width": widen((paint as Record<string, unknown>)["line-width"], dark ? 1 : 1.4),
            },
          } as LayerSpecification);
        } else if (id === "road_pier") paint["line-color"] = c.land;
        else if (id.includes("inner")) paint["line-color"] = c.road;
        break;
      }
      case "symbol": {
        const isRoad = id.startsWith("highway-name");
        const isWater = id.includes("water");
        const isPlace = id.startsWith("label_");
        paint["text-color"] = isWater ? c.waterLabel : isRoad ? c.roadLabel : id === "label_other" ? c.label : c.labelStrong;
        paint["text-halo-color"] = c.halo;
        paint["text-halo-width"] = isRoad ? 1.6 : 1.4;
        paint["text-halo-blur"] = 0.3;
        if (isPlace) {
          delete layout["icon-image"];
          layout["text-anchor"] = "center";
        }
        if (id === "label_other") {
          layout["text-transform"] = "none";
          layout["text-letter-spacing"] = 0.04;
          layout["text-font"] = ["Noto Sans Regular"];
          layout["text-size"] = ["interpolate", ["linear"], ["zoom"], 8, 11, 14, 13.5, 17, 15];
        }
        if (id === "label_village" || id === "label_town") {
          layout["text-size"] = ["interpolate", ["linear"], ["zoom"], 7, 11, 11, 13, 15, 15];
        }
        if (id === "label_city") layout["text-font"] = ["Noto Sans Bold"];
        break;
      }
      default:
        break;
    }
    layers.push(l);
  }

  // Put the generated minor-road casing directly beneath its road.
  const ordered: LayerSpecification[] = [];
  for (const l of layers) {
    if (l.id === "highway_minor_casing") continue;
    if (l.id === "highway_minor") {
      const casing = layers.find((x) => x.id === "highway_minor_casing");
      if (casing) ordered.push(casing);
    }
    ordered.push(l);
  }
  style.layers = ordered;
  return style;
}

let basePromise: Promise<StyleSpecification> | null = null;

/** Fetch the OpenFreeMap style once per page load; failures are not cached. */
export function loadBaseStyle(): Promise<StyleSpecification> {
  if (!basePromise) {
    basePromise = fetch(STYLE_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`style ${r.status}`);
        return r.json() as Promise<StyleSpecification>;
      })
      .catch((e) => {
        basePromise = null;
        throw e;
      });
  }
  return basePromise;
}

export async function loadBrandStyle(scheme: Scheme): Promise<StyleSpecification> {
  return brandStyle(await loadBaseStyle(), scheme);
}
