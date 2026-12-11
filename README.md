# LabourNet

[![CI](https://github.com/ASWINB2000/LabourNet/actions/workflows/ci.yml/badge.svg)](https://github.com/ASWINB2000/LabourNet/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Status: early MVP](https://img.shields.io/badge/status-early%20MVP-orange)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**An open-source marketplace that connects construction companies with labour contractors, labour teams and individual workers, starting in Kerala, India.**

> **Status: early MVP, not production-ready.** The core loop works end to end, but there are no payments yet, no real SMS, and the face check-in has not been tried on a real camera. See [docs/STATUS.md](docs/STATUS.md) for the honest list.

## The problem

Construction startups and small builders in Kerala struggle to find reliable labour. Established builders rely on a network of contractors they have known for years. A new company has no such network. Contractors, in turn, lose money on idle days between projects, and many of the workers (a large share are migrants from other states) have no way to find steady, fairly paid work.

## What LabourNet does

1. A **builder** posts a requirement: the trades and headcount, the site, the dates and the pay (per day, per hour, fixed, or per sq ft).
2. **Contractors** (with their crews) see jobs near them and apply or make an offer. Labour groups and individual workers are planned.
3. The builder compares bids, with ratings, past jobs and **show-up rate**, and accepts one.
4. On site, the crew **checks in and out**. The server checks the phone is inside the site boundary, and each worker can be verified with a face scan. Random spot checks and the builder's daily confirmation keep it honest.
5. The builder can rebook a good team, or request a replacement the same day if workers don't turn up.

Planned next: held payments and payouts through Razorpay, ratings, an ops admin area, Malayalam, Hindi and Bengali, and WhatsApp alerts.

## Screenshots

<p>
  <img src="docs/screenshots/b-home-iphone-light.png" width="190" alt="Builder home">
  <img src="docs/screenshots/c-map-selected-iphone-light.png" width="190" alt="Contractor job map">
  <img src="docs/screenshots/c-today-crew-iphone-light.png" width="190" alt="Crew check-in">
  <img src="docs/screenshots/b-job-today-iphone-light.png" width="190" alt="Builder daily attendance">
</p>

More in [`docs/screenshots/`](docs/screenshots/), including dark mode and desktop layouts.

## Roadmap

| Stage | Scope | State |
|---|---|---|
| 1 | Design system and core screens (PWA) | Done |
| 2 | OpenStreetMap maps | Done |
| 3 | Core loop on a real database: login, jobs, bids, accepting, check-in | Done |
| 4 | Attendance: face check-in, spot checks, supervisor confirmation, no-show replacement | Built, **real face engine not yet tested on a camera** |
| 5 | Payments: held funds, payouts, invoices, wage sheet | Not started |
| 6 | Worker role, ops admin area, ratings and disputes | Not started |
| 7 | Malayalam, Hindi and Bengali, WhatsApp and SMS alerts, offline check-in queue | Not started |
| 8 | Pilot in Kochi | Not started |

Details and the full to-do list are in [docs/STATUS.md](docs/STATUS.md).

## Tech stack

- **Next.js 16** (App Router) and **React 19**, TypeScript, **Tailwind CSS v4**, `motion` for animation
- A **responsive PWA**: installable on Android and iPhone, works on desktop. Design follows Apple's Human Interface Guidelines, with its own brand.
- **PostgreSQL** with **Prisma 7**
- **OpenStreetMap** maps: MapLibre GL JS, OpenFreeMap tiles, Photon search (no API keys)
- Face check-in runs **in the browser** with [Human](https://github.com/vladmandic/human); only an encrypted face embedding is stored
- Tests: Vitest (against a real Postgres) and Playwright

## Quick start

You need Node 22+, npm and PostgreSQL 16.

```bash
git clone https://github.com/ASWINB2000/LabourNet.git
cd LabourNet
npm install
cp .env.example .env      # then edit it; see docs/DEVELOPMENT.md
npm run db:dev            # Linux only: starts a local Postgres. Otherwise point DATABASE_URL at your own.
npm run db:migrate
npm run db:seed
npm run dev               # http://localhost:3000
```

Sign in with a demo number and the dev code `123456`: builder `+91 90000 00001`, contractor `+91 90000 00002`.
Full instructions, tests and troubleshooting are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Documentation

| Document | What it covers |
|---|---|
| [docs/STATUS.md](docs/STATUS.md) | What works, what doesn't, what to do next, good first issues |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Running, testing, maps, PWA install, attendance settings |
| [docs/MVP_PLAN.md](docs/MVP_PLAN.md) | Product design: stack, design system, screens, data model, attendance design, market research |
| [docs/PLAN.md](docs/PLAN.md) | Business plan: validation, legal setup, go-to-market, budget, risks |
| [docs/FACE_ACCURACY_TEST.md](docs/FACE_ACCURACY_TEST.md) | How to test face check-in on real crews |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |

## Contributing

Contributions are welcome, from code to translations to field knowledge about how construction labour works in Kerala. Read [CONTRIBUTING.md](CONTRIBUTING.md) and pick something from the [good first issues](docs/STATUS.md#good-first-issues). By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Found a security problem? Please do not open a public issue. See [SECURITY.md](SECURITY.md).

## A note on worker data

This project handles personal data of workers, including optional face data. Treat it with care. Consent must be explicit and in the worker's language, there must always be a non-biometric alternative, and face data must never be the only thing that decides someone's pay. Please keep to this in any contribution.

## Maps and data attribution

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), tiles by [OpenFreeMap](https://openfreemap.org). Keep the attribution visible on every map.

## License

[MIT](LICENSE)
