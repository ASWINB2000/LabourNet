# Project status and to-do list

_Last verified: 10 December 2026, on the `claude/modest-ramanujan-aziu43` branch._

LabourNet is an **early MVP**. The core loop works end to end on a real database, but it is **not production-ready**: there are no payments, no real SMS, and the face check-in has never been tried with a real camera. This file is the honest list of what's done, what's unfinished, and what to do next. If you want to contribute, start here.

## What was checked, and the result

| Check | Result |
|---|---|
| `npm run lint` | 0 errors, 1 warning (unused variable in `scripts/screenshots.mjs`) |
| `npx tsc --noEmit` | Passes |
| `npm run build` | Passes |
| `npm test` (Vitest, real Postgres) | 104 tests in 10 files pass |
| `npm run test:e2e` (Playwright, iPhone viewport) | 4 tests pass: full post→bid→accept→check-in loop, check-in refused outside the site, and two attendance flows (using the fake face engine) |
| `node scripts/face-sanity.mjs` (real face engine on sample photos) | **Fails, see item 1 below** |
| GitHub Actions CI | Added but **never run**, so it is untested |

The E2E log shows `The destination stream errored while writing data` from the dev server. The tests still pass. It looks like an aborted request, but nobody has investigated it.

## What works today

- **Auth:** phone number + OTP login, sessions (httpOnly cookie), builder and contractor roles. For local development the OTP is the fixed code `123456`.
- **Builder:** company and site setup (map picker with check-in radius), post a job (trades, headcount, pay model, dates, shift times, attachments), compare bids, accept one, see the job timeline and each day's attendance, confirm or flag the day, mark the job complete, rebook a team, request a replacement for no-shows.
- **Contractor:** team and roster, nearby job feed (list and map), apply or make an offer, track bids, crew check-in and check-out on site, spot checks, notifications.
- **Attendance (layered, see MVP_PLAN §4.6):** server-checked GPS geofence, kiosk-style face check-in with a liveness check, supervisor fallback and approval, random spot checks, no-show alert, show-up rate, 30-day photo deletion, and a scheduled job (`/api/cron/attendance`) that drives these.
- **Maps:** OpenStreetMap via MapLibre, OpenFreeMap tiles and Photon search, no API keys.
- **PWA shell:** installable, light and dark mode, offline fallback page, service worker (production build only).
- **Tests:** unit and integration tests against a real Postgres, plus Playwright end-to-end tests.

## Unfinished or unverified (most important first)

### 1. The real face engine has never run end to end
- The `HumanFaceEngine` (`lib/face/human-engine.ts`, built on `@vladmandic/human`) has **never been run against a real camera or a real face**. All automated tests use the fake engine.
- The sanity script `scripts/face-sanity.mjs` fails with `Failed to resolve module specifier '@vladmandic/human/dist/human.esm'`. The script bundles the engine with esbuild, which leaves the dynamic import unresolved. The Next.js build resolves it fine, so this is probably a harness problem, but that has not been confirmed.
- **To do:** fix the script (or replace it with a Playwright test that uses the real engine and a fake camera feed from a video file), then run the real accuracy test described in [FACE_ACCURACY_TEST.md](FACE_ACCURACY_TEST.md) on cheap Android phones with real crews, in sunlight, with helmets and dust.
- The match threshold (`FACE_MATCH_THRESHOLD`, default 0.6) is a starting guess, not a tuned value.
- Face matching must never be the only thing that decides pay. A mismatch goes to supervisor review by design.

### 2. No money flow yet (build step 5)
Nothing collects or pays money. Needed: Razorpay collection (advance and milestones), holding funds until approval, payouts to contractors, GST invoices, and the contractor wage sheet. Until this exists, the platform has little to stop builders and contractors going around it. The Payments (builder) and Earnings (contractor) tabs are placeholders.

### 3. Worker role does not exist
"I am a worker" is greyed out as "Coming soon" (`components/auth/welcome.tsx`, `components/auth/role-choice.tsx`). Individual workers cannot sign in. The planned screens W1 to W4 (job alert, today's job, payments, profile) are not built. Today a worker exists only as a roster entry that the team lead manages.

### 4. No ops/admin area (step 6)
No admin role or screens: KYC review, manual matching, disputes, payout approval, dashboard. KYC document upload exists in the schema but nothing reviews it. The "ID verified" and "Athidhi registered" badges are flags set in the database, not a real verification.

### 5. Ratings and disputes
The `Rating` and `Dispute` tables exist, but there are no screens or logic for them.

### 6. Real messaging
- SMS OTP: `Msg91OtpProvider` is a stub. A real provider (MSG91 or similar) and a DLT-registered template are needed.
- WhatsApp Business API alerts: not started. This matters because iPhone web push only works for installed PWAs.
- Web Push: not started. Notifications are in-app only, refreshed by polling every 30 seconds.

### 7. Languages
Only English. The language tiles on the welcome screen are visual only. Malayalam, Hindi, Bengali (and ideally Odia and Assamese) are needed. No i18n framework is installed yet. The plan suggested `next-intl`.

### 8. Storage
Uploads (job attachments, check-in photos, KYC) go to local disk (`./.uploads`). The S3/R2 driver is a stub. Production needs object storage.

### 9. Offline and weak networks
The service worker caches the app shell and map tiles. **Check-ins made without network are not queued**, so a check-in on a site with no signal fails. A queue that syncs later was planned and not built.

### 10. Smaller gaps
- No screen to change the crew after a bid is accepted. The crew is picked automatically from the roster.
- Check-in is one GPS reading per tap, not per worker.
- The `/design` page still uses `lib/mock.ts` sample data.
- The rotating site QR code (a stronger presence check for high-value jobs) and a team trust score are not built.
- No account deletion, data export or "remove my face data" button for workers themselves.
- No rate limiting outside OTP sending and face attempts.
- Prisma is pinned to 7.10.1 because the `latest` tag on npm is an 8.0 release candidate.

### 11. Legal and compliance (not code, but blocks launch)
- Face data is sensitive personal data under India's DPDP Act. The consent screen is written but **no lawyer has reviewed it**. There are no privacy policy or terms pages.
- A labour lawyer should confirm the operating model against the Labour Codes, the inter-state migrant worker rules and Kerala's Athidhi portal. See [PLAN.md](PLAN.md).
- Do not use Aadhaar face authentication. It is limited to licensed entities.
- Check the name "LabourNet" for trademark conflicts before launch.

### 12. Deployment and operations
- Nothing is deployed. There is no hosting, domain, staging or production database.
- Self-host map tiles (Protomaps PMTiles) and Photon before real traffic. The public OpenFreeMap and Photon servers are fair-use only, and Photon timed out during testing.
- Vercel's free plan limits cron jobs to once a day. The attendance job is set to run every 5 minutes (`vercel.json`), which needs a paid plan or another scheduler.
- No error tracking, uptime monitoring or backups.

### 13. Repository hygiene
- `dev-db.sh` only works on Linux with PostgreSQL 16 installed at a standard path. A `docker-compose.yml` for Postgres would make setup easier on Mac and Windows.
- About 8 MB of screenshots are committed under `docs/screenshots/`. Before the repo grows, consider moving them to GitHub Releases or Git LFS.
- Playwright tests are not part of CI yet.
- `generated/` (the Prisma client) is gitignored and rebuilt by `npm install`.

## Suggested order

1. **Prove face check-in works** (item 1). It is the riskiest assumption and needs a real device.
2. **Money flow** (item 2) in Razorpay test mode.
3. **Worker role** (item 3) and **ops admin** (item 4).
4. **Languages and WhatsApp/SMS** (items 6, 7) before the Kochi pilot.
5. **Offline check-in queue** (item 9), then deployment (item 12).
6. Lawyer review (item 11) in parallel from now on.

## Good first issues

- Add `docker-compose.yml` for local Postgres, and test setup on macOS and Windows.
- Add `next-intl` and translate the welcome and login screens into Malayalam, Hindi and Bengali.
- Fix the unused-variable warning and the `destination stream errored` message in the E2E log.
- Write Playwright tests for the contractor roster and the notifications screens.
- Run an accessibility audit (VoiceOver, TalkBack, contrast) on the five main screens and fix what it finds.
- Add a "delete my account and face data" screen.
- Build the offline check-in queue (IndexedDB + background sync where available).
