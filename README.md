# LabourNet

A marketplace connecting construction companies in Kerala with labour contractors, labour groups and individual workers.

- [docs/PLAN.md](docs/PLAN.md): business execution plan
- [docs/MVP_PLAN.md](docs/MVP_PLAN.md): MVP build plan (PWA, design system, screens, sprints)

## Running locally

Requires Node 22+, npm and PostgreSQL 16 (binaries in `/usr/lib/postgresql/16/bin`, or any Postgres you can point `DATABASE_URL` at).

```bash
npm install                  # also runs `prisma generate`
cp .env.example .env         # DATABASE_URL, AUTH_SECRET, ALLOW_DEV_OTP=true
npm run db:dev               # scripts/dev-db.sh: creates ./.pgdata, starts Postgres on :5432, creates `labournet` + `labournet_test`
npm run db:migrate           # prisma migrate dev (apply migrations) + generate the client
npm run db:seed              # trades + demo data (SEED_RESET=1 npm run db:seed wipes first)
npm run dev                  # http://localhost:3000
```

`scripts/dev-db.sh` runs the server as the `postgres` OS user (it refuses to run as root) and also supports `stop` and `status`.
There is no PostGIS: distance filters use a plain haversine SQL expression, so the same queries work on Neon or Supabase.

**Demo accounts** (all sign in with the dev OTP code `123456`, accepted only when `ALLOW_DEV_OTP=true` and `NODE_ENV` is not production; the real code is also logged to the server console):

| Phone | Who |
| --- | --- |
| `+91 90000 00001` | Builder: Coastline Builders (2 Kochi sites) |
| `+91 90000 00002` .. `06` | Contractor team leads: Rafiq's Masonry Crew, Sundar & Team, Bengal Tile Works, Joseph Constructions Crew, Anil Plastering Group |
| any other number | New user: pick a role, then onboard |

The core loop: builder posts a job (with drawings) → contractor applies or makes an offer → builder accepts → crew checks in on site
(the server verifies the GPS fix against the site's geofence) → builder sees attendance → job completed → "Rebook this team".
Sessions use an httpOnly cookie; route protection lives in `proxy.ts` (Next 16's replacement for middleware) and every loader and
server action checks the session and role again. Uploads go to `./.uploads` (gitignored) through the authenticated `/api/files/...` route; set `STORAGE_DRIVER=s3` (stub) for object storage.
The OTP provider is `DevOtpProvider`; `Msg91OtpProvider` is a stub that needs `MSG91_AUTH_KEY` and a template id.

Tests and checks:

```bash
npm test                     # Vitest on labournet_test (migrates + seeds it first): geofence, OTP, bids, authorization, feed, presence, show-up rate
npm run test:e2e             # Playwright, iPhone viewport, own dev server on :3100 against labournet_test
npm run lint && npx tsc --noEmit
npm run build && npm run start     # service worker only registers in production
```

Entry points: `/` (welcome), `/login`, `/b` (builder), `/c` (contractor / team lead), `/design` (component gallery, uses `lib/mock.ts`).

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
node scripts/screenshots.mjs      # resets labournet_test, seeds it, starts `next start` on :3100 if needed
```

Pages are captured signed in: the script inserts session rows for the demo users (the dev OTP is disabled in production builds).

Writes iPhone 15 (light and dark, PNG) and desktop 1440x900 (JPEG) captures to `docs/screenshots/`. It grants geolocation near the demo site, launches Chromium with software WebGL and waits for every map to go idle; set `HTTPS_PROXY` if the browser needs a proxy to reach the tile host.
Set `ONLY=c-feed` to filter, or `BASE_URL=...` to use a running server. Regenerate PWA icons with `node scripts/generate-icons.mjs`.

