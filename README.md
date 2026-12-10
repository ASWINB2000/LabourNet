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

Writes iPhone 15 (light and dark) and desktop 1440x900 captures to `docs/screenshots/`.
Set `ONLY=c-feed` to filter, or `BASE_URL=...` to use a running server. Regenerate PWA icons with `node scripts/generate-icons.mjs`.

