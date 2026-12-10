# LabourNet

A marketplace connecting construction companies in Kerala with labour contractors, labour groups and individual workers.

- [docs/PLAN.md](docs/PLAN.md): business execution plan
- [docs/MVP_PLAN.md](docs/MVP_PLAN.md): MVP build plan (PWA, design system, screens, sprints)

## Running locally

Requires Node 22+ and npm.

```bash
npm install
npm run dev          # http://localhost:3000
```

The app runs entirely on mock data (`lib/mock.ts`): no database, auth or external APIs yet. Entry points:
`/` (welcome), `/b` (builder), `/c` (contractor / team lead), `/design` (component gallery).

Production build and checks:

```bash
npm run lint
npm run build && npm run start     # service worker only registers in production
DATABASE_URL=postgresql://u:p@localhost:5432/x npx prisma validate
```

### Maps

Real OpenStreetMap maps, no API keys: [MapLibre GL JS](https://maplibre.org) renders the [OpenFreeMap](https://openfreemap.org)
`positron` vector style, recoloured in code to the brand look (light and dark, `lib/geo/map-style.ts`). Place search and reverse
geocoding use [Photon](https://photon.komoot.io) (`lib/geo/photon.ts`, biased to Kochi); distances are straight-line haversine.
MapLibre is loaded lazily with `next/dynamic`, so only map screens download it; `scripts/copy-maplibre-worker.mjs` copies its web
worker to `public/vendor/` before `dev` and `build`. Components live in `components/map/`; the old `StaticMap` is the fallback when
WebGL or the style is unavailable. The service worker caches the style, sprites and glyphs (stale-while-revalidate) and up to 300 vector tiles
(cache-first); Photon is never cached.

Attribution ("© OpenStreetMap contributors · OpenFreeMap", plus OpenMapTiles) is legally required and shown by the compact attribution control on every map.
The OpenFreeMap and Photon public instances are fair-use services without an SLA: for production traffic, self-host
[Protomaps PMTiles](https://protomaps.com) for tiles and run your own Photon instance.

### Install as an app (PWA)

- **iPhone (Safari):** open the site, tap Share, then **Add to Home Screen**.
- **Android (Chrome):** open the menu and tap **Install app** (or accept the install prompt).
- **Desktop (Chrome/Edge):** click the install icon in the address bar.

The PWA needs HTTPS (or localhost) and a production build to register the service worker.

### Screenshots

```bash
npm run build
node scripts/screenshots.mjs      # starts `next start` on :3100 if needed
```

Writes iPhone 15 (light and dark, PNG) and desktop 1440x900 (JPEG) captures to `docs/screenshots/`. It grants geolocation near the demo site, launches Chromium with software WebGL and waits for every map to go idle; set `HTTPS_PROXY` if the browser needs a proxy to reach the tile host.
Set `ONLY=c-feed` to filter, or `BASE_URL=...` to use a running server. Regenerate PWA icons with `node scripts/generate-icons.mjs`.

