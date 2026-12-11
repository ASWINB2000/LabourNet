# LabourNet MVP: Build Plan

This expands Phase 3 of [PLAN.md](PLAN.md) into a concrete build plan. **It replaces the earlier stack choice (native app + separate web app) with a single responsive Progressive Web App (PWA)** that builders, contractors, workers and ops all use, installable to the home screen on Android and iOS.

**Design direction:** Apple Human Interface Guidelines (HIG) for feel and polish. UX *patterns* borrowed from on-demand marketplaces: a service-category grid and booking flow (like Urban Company), and a map with a bottom sheet plus live job status (like Uber). LabourNet gets its own brand, colours, icons and copy; we borrow patterns, not their look or assets.

---

## 1. MVP scope (what ships)

| Area | In MVP | Later |
|---|---|---|
| Builder | Sign up, sites, post job, compare bids, accept, attendance view, milestone approval, pay, rate | Subscriptions, multi-user company accounts, analytics |
| Contractor / team lead | Sign up + KYC upload, team roster, job feed, apply/bid, assign crew, check-in, earnings | Advances, team chat, document wallet |
| Worker | Sign up, profile/trade, job alerts, accept, check-in, payments view | Skill certificates, insurance |
| Ops admin | Approve KYC, manual match, disputes, payouts, dashboard | Automated matching, fraud detection |
| Platform | Phone OTP, push + WhatsApp notifications, Malayalam/Hindi/Bengali/English, offline shell, dark mode | Voice/IVR, AI matching |

**Success criteria for MVP:** A builder posts a job on a phone in under 2 minutes, a contractor applies in under 30 seconds, and a full job runs from post to payout with no ops intervention except KYC approval.

---

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | One codebase for every role, server rendering, API routes |
| UI | **Tailwind CSS + Radix UI primitives** (via shadcn/ui, restyled to the design system below) | Accessible components, full control over the look |
| Motion | **Framer Motion** | Spring animations, bottom sheets, gestures |
| PWA | **Serwist** (service worker), Web App Manifest, Web Push | Install, offline shell, notifications |
| Data / API | **Prisma + PostgreSQL (with PostGIS)**, server actions + typed route handlers | Type-safe, geo queries for nearby jobs |
| Hosting | Vercel (Mumbai region) + Neon/Supabase Postgres (Mumbai) | Fast to ship; move to AWS later if needed |
| Auth | Phone OTP (MSG91 or Firebase Auth) + session cookies | No passwords for workers |
| Files | S3-compatible storage (Supabase Storage / Cloudflare R2) | KYC docs, check-in photos |
| Maps | **MapLibre GL JS + OpenStreetMap data**: OpenFreeMap vector tiles (free, no key), **Photon** for place search and reverse geocoding. For production traffic, self-host Protomaps PMTiles (on R2/S3) and Photon | Free map data, fully restylable to our brand |
| Payments | Razorpay: Orders/Checkout (collect), Route (split/hold), RazorpayX (payouts) | UPI-first, escrow-like flow |
| Face check-in | **Human** (`@vladmandic/human`) or MediaPipe Face Landmarker running **in the browser** (WASM/WebGL): face detection, liveness (blink and head turn) and a face embedding to compare with the enrolled one. Server fallback: AWS Rekognition (Mumbai) if on-device accuracy isn't good enough | No per-scan API cost; face images don't need to leave the phone |
| Messaging | WhatsApp Business API via Gupshup/Interakt + Web Push | Supply side lives on WhatsApp |
| i18n | `next-intl` (en, ml, hi, bn) | Built in from day one |
| Testing | Vitest (unit), Playwright (E2E on mobile viewports), Lighthouse CI | PWA and performance gates |
| Monitoring | Sentry + Vercel Analytics | Errors and Web Vitals |

### PWA facts to design around
- **iOS:** Push works only after the user adds the app to the Home Screen (iOS 16.4+). Build an "Add to Home Screen" coach sheet and **keep WhatsApp as the guaranteed alert channel**.
- **No background GPS in a PWA.** Attendance uses active check-ins (GPS + face scan) plus random spot checks while the app is open. See §4.6.
- Camera: use `<input type="file" accept="image/*" capture="environment">` for check-in photos and KYC. Works everywhere.
- Offline: cache the app shell and the user's active jobs. Queue check-ins made offline and sync when back online (sites often have poor signal).

---

## 3. Design system ("Apple-like, built for site conditions")

### 3.1 Principles (from Apple HIG, adapted)
1. **Clarity:** one primary action per screen, large legible type, icons always paired with labels (literacy varies).
2. **Deference:** content first. Plain backgrounds, subtle separators, no decorative clutter.
3. **Depth:** layered surfaces. Bottom sheets over maps, translucent nav bars, modal cards that show where you came from.
4. **Built for the site:** big touch targets (≥ 44pt, primary buttons 52pt), high contrast for sunlight, works one-handed and with gloves or dusty hands.

### 3.2 Tokens
| Token | Value |
|---|---|
| Font | System stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Noto Sans", "Noto Sans Malayalam", "Noto Sans Devanagari", "Noto Sans Bengali", sans-serif`. Renders as SF on iPhone, Roboto on Android, with proper Indic fallbacks. |
| Type scale (iOS-like) | Large Title 34/41 bold · Title 1 28 · Title 2 22 · Title 3 20 · Headline 17 semibold · Body 17 · Callout 16 · Subhead 15 · Footnote 13 · Caption 12 |
| Spacing | 4pt base; screen margin 16 (phone) / 24 (tablet+); card padding 16 |
| Radius | 10 (inputs, chips) · 14 (cards) · 22 (sheets) · full (pills, avatars) |
| Brand colour | **Primary: "Laterite" `#C2410C`**, a warm terracotta drawn from Kerala's laterite brick. Accent: **"Backwater teal" `#0F766E`** for success/money states. (Both pass WCAG AA on white for text ≥ 17pt semibold; verify final pairs with a contrast check.) |
| Neutrals | iOS-style system grays: background `#F2F2F7` / card `#FFFFFF` / separator `rgba(60,60,67,0.18)` / label `#000` / secondary label `rgba(60,60,67,0.6)`; dark mode equivalents `#000`/`#1C1C1E`/`#2C2C2E` |
| Semantic | Success `#16A34A` · Warning `#D97706` · Danger `#DC2626` · Info `#2563EB` |
| Elevation | Mostly flat; sheets use a soft shadow plus `backdrop-filter: blur(20px)` on translucent bars |
| Icons | **Lucide** (SF Symbols' licence only allows use on Apple platforms, so it can't be used on the web), 1.75 stroke, sized to match text |
| Motion | Springs (stiffness ~300, damping ~30), 200–350 ms; sheets slide up, cards scale 0.98 on press; honour `prefers-reduced-motion` |
| Haptics | `navigator.vibrate(10)` on key confirmations (Android; iOS ignores it, which is fine) |

### 3.3 Core components
Large-title nav bar (collapses on scroll) · Translucent tab bar (bottom on phone, sidebar on desktop) · Bottom sheet (snap points: peek / half / full) · Inset grouped list (iOS Settings style) · Segmented control · Trade chip / category tile · Stepper (headcount +/−) · Job card · Bid card · Status pill · Timeline (job progress) · Map with pin · Photo capture tile · OTP input (6 boxes, autofill via `autocomplete="one-time-code"`) · Rating stars · Toast / banner · Empty state · Skeleton loaders · Action sheet (confirmations).

### 3.4 Responsive layout
| Breakpoint | Layout |
|---|---|
| < 640px (phone) | Single column, bottom tab bar, bottom sheets for detail and forms |
| 640–1024px (tablet) | Two columns where useful (list + detail), tab bar becomes a side rail |
| ≥ 1024px (desktop, mostly builders/ops) | Sidebar navigation, list-detail split view, map panel beside lists, tables for ops |

Safe areas: use `env(safe-area-inset-*)` so the tab bar and sheets clear the iPhone home indicator. Manifest: `display: standalone` with theme colours for light and dark.

---

## 4. Screen inventory

Patterns noted as **[UC]** are marketplace-style service booking; **[Uber]** is map + bottom sheet + live status.

### 4.1 Shared / onboarding
| # | Screen | Notes |
|---|---|---|
| S1 | Splash / language picker | Big language tiles (ML · HI · BN · EN), shown first, changeable later |
| S2 | Phone entry | +91 prefix, numeric keypad, single CTA |
| S3 | OTP | 6-box input, auto-read, resend timer |
| S4 | Role choice | Three large cards: "I need workers" (builder) / "I lead a team" (contractor) / "I am a worker" |
| S5 | Install coach | iOS: "Tap Share → Add to Home Screen" illustrated sheet; Android: native install prompt |
| S6 | Notification permission | Explain the value first, then ask; WhatsApp opt-in toggle |

### 4.2 Builder
| # | Screen | Pattern | Notes |
|---|---|---|---|
| B1 | Home | [UC] | Large title "Good morning, {name}", **trade category grid** (Mason, Helper, Plasterer, Tiler, Bar bender, Carpenter, Painter, Electrician, Plumber), "Active jobs" carousel, quick "Post a job" button |
| B2 | Site list / add site | [Uber] | Full-screen map with a draggable pin, bottom sheet with address, site name and photo |
| B3 | Post job: step flow | [UC] | Sheet-based stepper: ① trades + headcount steppers → ② site + dates (calendar) + working hours → ③ pay model segmented control (Per day / Per hour / Fixed / Per sq ft) + rate with a **"typical rate in Kochi" hint** → ④ extras (food, stay, tools provided) + notes/photos → ⑤ review card with an estimated total |
| B4 | Job posted / matching | [Uber] | Map of the site with a pulsing ring, "Notifying 24 teams nearby…", live count of views and bids |
| B5 | Bids list | [UC] | Bid cards: team avatar stack, name, ★ rating, jobs done, distance, price, "Verified" badge; sort by price / rating / distance |
| B6 | Team profile | [UC] | Hero header, stats row (rating · jobs · years), crew list with trades, reviews, past job photos, "Accept bid" sticky CTA |
| B7 | Accept + pay advance | | Summary sheet, milestone breakdown, Razorpay checkout (UPI first) |
| B8 | Job detail / live status | [Uber] | Timeline (Posted → Team confirmed → On site → Milestone 1 → Completed), today's attendance ("8/10 checked in" with photo thumbnails), milestone cards with Approve buttons |
| B9 | Attendance log | | Calendar heatmap + per-day list of check-in photos with time and GPS badge |
| B10 | Payments & invoices | | Inset grouped list: paid, held in escrow, upcoming; download GST invoice |
| B11 | Rate & review | | Stars + quick tags (On time, Quality work, Clean site) + optional note |
| B12 | Jobs tab | | Segmented control: Active / Upcoming / Completed |
| B13 | Account | | iOS Settings-style grouped list: company details, GST, sites, language, help, logout |

### 4.3 Contractor / team lead
| # | Screen | Pattern | Notes |
|---|---|---|---|
| C1 | KYC & team setup | | Step flow: ID photo, selfie, trades, team size, home area; "Under review" state |
| C2 | Job feed (home) | [Uber] | Toggle **List / Map**; job cards with trade icons, headcount, dates, pay (large, bold), distance; filters as chips |
| C3 | Job detail | | Map snippet, scope, dates, pay breakdown, builder rating, "Apply at ₹X" primary + "Make an offer" secondary |
| C4 | Bid sheet | | Rate input with ± stepper, crew size, start date, short note; shows "You'll receive ₹Y after fees" |
| C5 | My team | | Crew roster with trade, phone, availability toggle; add member by phone (sends WhatsApp invite) |
| C6 | Assign crew | | Checklist of members for an accepted job, headcount progress ring |
| C7 | Today / check-in | [Uber] | Map with site geofence and live location dot; "Start crew check-in" enabled inside the geofence; each worker does a face scan in turn on the lead's phone (see §4.6); check-out in the evening |
| C7a | Spot check | | Opened from a push/WhatsApp prompt: GPS + face scan of 2–3 randomly chosen crew members within 15 minutes |
| C8 | Active job | | Timeline, milestones, "Request milestone approval" with photo upload |
| C9 | Earnings | | Large balance, upcoming payouts, history, bank/UPI details |
| C10 | Ratings & profile | | Public profile preview: what builders will see |

### 4.4 Worker (kept extremely simple)
| # | Screen | Notes |
|---|---|---|
| W1 | Home | Huge cards: "New job near you" with pay per day in very large type, Accept / Not now |
| W2 | My job today | Site, address with "Open in Maps", Check-in button + selfie |
| W3 | Payments | List of days worked and amounts |
| W4 | Profile | Trade, experience, language, team (if any) |

Worker screens use icon + text everywhere, minimal typing, and an optional **audio button** that reads the card aloud with the Web Speech API (supports Hindi, Malayalam support varies by device).

### 4.5 Ops admin (desktop-first)
| # | Screen | Notes |
|---|---|---|
| A1 | Dashboard | KPIs: open jobs, fill rate, time to fill, no-shows, GMV |
| A2 | KYC queue | Split view: list + document viewer, Approve / Reject with reason |
| A3 | Jobs board | Kanban: Open → Bidding → Confirmed → In progress → Completed / Disputed |
| A4 | Manual match | Job on the left, ranked nearby teams on the right, "Push to team" button |
| A5 | Disputes | Thread with evidence (photos, attendance), resolution actions |
| A6 | Payouts | Approve batch payouts, status from RazorpayX |

**Total: ~39 screens**, of which about 25 are core to the first pilot.

---

### 4.6 Attendance and presence verification

**Constraint:** a PWA cannot read location in the background, so we can't track people all day (and we shouldn't: it's invasive and drains batteries). Instead we collect **several cheap, hard-to-fake signals** while the app is open, and let the builder confirm. No single signal decides pay; together they make cheating more effort than it's worth.

| Layer | When | How | What it proves |
|---|---|---|---|
| 1. Crew check-in (geofence + face) | Start of shift | The team lead's phone must be **inside the site geofence** (GPS accuracy ≤ 100 m). Then **"kiosk mode"**: the lead hands the phone to each worker in turn, who does a face scan (≈3 s, with a blink/turn-head liveness check) and is matched against the crew roster | The right people are at the right place. Works for workers **without smartphones**, which is common |
| 2. Random spot checks | 1–2 times a day, at random times | Push notification + WhatsApp message to the lead: "Quick check: 15 minutes". Opens the app → GPS check → face scan of **2–3 randomly picked** crew members | People didn't check in and leave. Random timing makes gaming hard |
| 3. Check-out | End of shift | Same as check-in, faster: face scan of everyone leaving | Hours worked, needed for hourly pay and overtime |
| 4. Supervisor confirmation | Daily | The builder's site engineer gets a summary ("8 of 10 checked in, 1 spot check passed") and taps **Confirm** or **Flag**. No action in 24 h counts as confirmed | The paying party agrees, which settles most disputes before they start |
| 5. Optional: rotating site code | At check-in, for high-value jobs | The supervisor's phone shows a QR code that **changes every 30 seconds** (TOTP); the lead scans it | Physical presence next to the supervisor; can't be shared on WhatsApp like a printed QR |

**Face scan design**
- **Enrolment** happens at KYC: one live selfie with a liveness check, which ops compares against the photo ID. We store a **face embedding** (a list of numbers), not a face database for any other use.
- **Matching runs on the phone** (Human / MediaPipe in WebGL/WASM), so there's no per-scan API cost and it works on weak networks. The check-in record keeps the match score, the liveness result, GPS, accuracy and time. It also keeps one compressed photo for dispute evidence, **auto-deleted after 30 days**.
- **Failure handling:** a low score lets the user retry twice, then falls back to "supervisor approves this worker manually". Never silently mark someone absent.
- **Spoofing:** liveness defeats photos held up to the camera. Browsers can't reliably detect mock-GPS apps, which is why the other layers exist.
- **Consent and law:** face data is sensitive personal data. Take explicit opt-in consent in the worker's language, with a non-biometric alternative (supervisor confirmation, or a site code). Use the data only for attendance. Delete the embedding when the worker leaves the platform. **Do not use Aadhaar face authentication**: it's limited to licensed entities. Get this reviewed by a lawyer before the pilot.

**Trust score (later):** each team builds a reliability score from check-in streaks, passed spot checks, supervisor flags and no-shows. High scores mean fewer spot checks and rank higher in bids. That's a reward for honest teams rather than more surveillance.

**Data model additions**
```prisma
model FaceProfile { id String @id @default(cuid()) workerId String @unique embedding Bytes /* encrypted */ enrolledAt DateTime consentAt DateTime }
model PresenceCheck { id String @id @default(cuid()) engagementId String workerId String kind CheckKind
                      at DateTime lat Float lng Float accuracyM Float insideGeofence Boolean
                      faceScore Float? livenessPassed Boolean? photoUrl String? /* 30-day retention */ method String /* face|supervisor|site_code */ }
enum  CheckKind   { CHECK_IN SPOT_CHECK CHECK_OUT }
model DailyConfirmation { id String @id @default(cuid()) engagementId String date DateTime confirmedById String? status String /* confirmed|flagged|auto */ note String? }
```
(`PresenceCheck` replaces the simpler `Attendance` model in §5.)

**Build order:** geofence + GPS check-in (Sprint 6), then kiosk-mode face check-in and spot checks (Sprint 6–7, after a quick on-device accuracy test with real crews), then supervisor confirmation (Sprint 7). The rotating site code and trust score come after the pilot.

---

### 4.7 Market inspirations, and what we take from each

| Player | What they do | What we borrow |
|---|---|---|
| **Project Hero** (Bengaluru, seed-funded) | Construction labour marketplace **plus contractor software**: attendance, daily wage reports, online salary payment | Give contractors **free crew-management tools** (roster, attendance, wage sheet). Tools are what keep them on the platform between jobs |
| **Captech eFORCE** | Started as a marketplace where developers post requirements with BOQ, drawings, scope and timelines; relaunched as a labour-management app for contractors | Allow **attachments on job posts** (drawings/BOQ photos). Their pivot is a warning: a pure marketplace gets bypassed, and workflow keeps people |
| **Digital Labour Chowk** | Digitised labour junctions; free for workers, employers pay a small fee per profile view | Workers never pay. Keep the worker flow almost zero-effort |
| **Bandhoo** | Marketplace for SME contractors and workers | Same segment, so validates the demand |
| **Bhailog** (Kollam) | Job aggregator for migrant workers in Kerala | A local competitor for worker attention; we win on builder demand and guaranteed pay |
| **Traba / Indeed Flex / Job & Talent** (US/EU staffing) | Pay only for filled shifts; two-way ratings; **fill-rate and no-show stats** shown publicly; supervisors alerted to no-shows in real time | **"Pay only for workers who show up"** promise; show each team's **show-up rate** on bid cards; **no-show alert + one-tap replacement request** at shift start |
| **Athidhi Kerala** (state portal) | Registration of migrant workers | **"Athidhi registered" badge** on worker profiles (manually verified in the MVP) |
| **Urban Company / Uber** | Category grid and booking flow; map with bottom sheet and live status | Already in the UI. Add **"Rebook this team"** on completed jobs, as UC does with favourite professionals |

**Features added to the MVP because of this:**
1. Contractor **wage sheet**: per-worker days × rate, mark each worker paid (UPI link), export as PDF/CSV
2. **Show-up rate** and on-time stats on team profiles and bid cards
3. **No-show alert** to the builder 30 min after shift start, with a "Request replacement" button that re-opens the job for the missing headcount
4. **Rebook team** from a completed job (sends a direct offer to that team first)
5. **Attachments** (photos/PDF of drawings, BOQ) on job posts
6. **Athidhi / ID verified** badges

### 4.8 Delivery order (revised)
| Step | Scope |
|---|---|
| ✅ 1 | PWA shell, design system, hero screens on mock data |
| ✅ 2 | OpenStreetMap maps (MapLibre + OpenFreeMap + Photon) |
| 3 | **Core loop on a real database:** phone OTP auth (dev OTP provider until MSG91 is set up), Postgres + Prisma, builder company/sites/post job with attachments, contractor team + roster, nearby job feed, bids, accept → engagement, GPS check-in/out records, in-app notifications, rebook |
| 4 | **Attendance:** kiosk-mode face check-in with liveness, random spot checks, check-out, supervisor daily confirmation, no-show alert + replacement, show-up rate |
| 5 | **Money:** Razorpay test mode (collect advance/milestones, hold, payouts), invoices, contractor wage sheet |
| 6 | **Ops admin + trust:** KYC queue, manual match, disputes, payouts, ratings, badges |
| 7 | **Pilot hardening:** i18n (ml/hi/bn), Web Push + WhatsApp templates, E2E tests, deploy |

Steps 3–4 need no outside accounts. Step 5 needs a Razorpay account (test mode is enough to build); step 7 needs WhatsApp Business API and SMS OTP accounts.

---

## 5. Data model (Prisma, first cut)

```prisma
model User        { id String @id @default(cuid()) phone String @unique name String? locale String @default("en") role Role createdAt DateTime @default(now()) }
enum  Role        { BUILDER CONTRACTOR WORKER ADMIN }

model Company     { id String @id @default(cuid()) ownerId String name String gstin String? sites Site[] jobs Job[] }
model Site        { id String @id @default(cuid()) companyId String name String address String lat Float lng Float geofenceM Int @default(200) }

model Trade       { id String @id slug String @unique nameEn String nameMl String nameHi String nameBn String icon String }

model Job         { id String @id @default(cuid()) companyId String siteId String title String description String?
                    startDate DateTime endDate DateTime hoursPerDay Int payModel PayModel status JobStatus
                    foodProvided Boolean @default(false) stayProvided Boolean @default(false)
                    requirements JobRequirement[] bids Bid[] engagement Engagement? createdAt DateTime @default(now()) }
enum  PayModel    { PER_DAY PER_HOUR FIXED PER_SQFT }
enum  JobStatus   { DRAFT OPEN BIDDING CONFIRMED IN_PROGRESS COMPLETED CANCELLED DISPUTED }
model JobRequirement { id String @id @default(cuid()) jobId String tradeId String headcount Int rate Int /* paise */ }

model Team        { id String @id @default(cuid()) leadId String name String kycStatus KycStatus baseLat Float baseLng Float
                    rating Float @default(0) jobsDone Int @default(0) members TeamMember[] }
model Worker      { id String @id @default(cuid()) userId String? name String phone String tradeId String yearsExp Int? kycStatus KycStatus }
model TeamMember  { teamId String workerId String @@id([teamId, workerId]) }
enum  KycStatus   { PENDING APPROVED REJECTED }

model Bid         { id String @id @default(cuid()) jobId String teamId String? workerId String? amount Int crewSize Int note String? status BidStatus createdAt DateTime @default(now()) }
enum  BidStatus   { PENDING ACCEPTED REJECTED WITHDRAWN }

model Engagement  { id String @id @default(cuid()) jobId String @unique teamId String? workerId String? agreedAmount Int
                    milestones Milestone[] attendance Attendance[] payments Payment[] ratings Rating[] }
model Milestone   { id String @id @default(cuid()) engagementId String title String amount Int status MilestoneStatus photoUrls String[] approvedAt DateTime? }
enum  MilestoneStatus { PENDING SUBMITTED APPROVED PAID }
model Attendance  { id String @id @default(cuid()) engagementId String workerId String date DateTime checkInAt DateTime checkInLat Float checkInLng Float photoUrl String insideGeofence Boolean }
model Payment     { id String @id @default(cuid()) engagementId String direction PayDir amount Int status String razorpayRef String? createdAt DateTime @default(now()) }
enum  PayDir      { COLLECT PAYOUT REFUND }
model Rating      { id String @id @default(cuid()) engagementId String fromUserId String toUserId String stars Int tags String[] comment String? }
model KycDocument { id String @id @default(cuid()) ownerUserId String type String url String status KycStatus }
model Dispute     { id String @id @default(cuid()) engagementId String raisedById String reason String status String resolution String? }
```
Money is stored as integer paise. Nearby-job queries use PostGIS (`ST_DWithin`) through a raw SQL helper. Add relations and indexes when implementing.

---

## 6. App architecture

```
labournet/
├─ app/
│  ├─ (auth)/            language, phone, otp, role
│  ├─ (builder)/b/...    home, jobs, post, bids, job/[id], payments, account
│  ├─ (contractor)/c/... feed, job/[id], team, today, earnings, profile
│  ├─ (worker)/w/...     home, today, payments, profile
│  ├─ (admin)/admin/...  dashboard, kyc, jobs, match, disputes, payouts
│  ├─ api/               razorpay webhooks, whatsapp webhooks, push subscribe
│  ├─ manifest.ts        PWA manifest
│  └─ sw.ts              Serwist service worker
├─ components/ui/        design-system components (sheet, list, navbar, tabbar…)
├─ components/domain/    JobCard, BidCard, TradeGrid, Timeline, CheckInButton…
├─ lib/                  auth, db, geo, payments, notify (push + WhatsApp), i18n
├─ messages/             en.json, ml.json, hi.json, bn.json
├─ prisma/               schema.prisma, migrations, seed (trades, demo data)
└─ tests/                unit + Playwright (iPhone 15 & Pixel 7 viewports)
```

Routes are split by role, with middleware that checks the session's role. Everything renders on the server by default; client components only where there's interaction (sheets, maps, forms).

---

## 7. Build sprints (12 weeks)

| Sprint | Weeks | Deliverables | Demo at end |
|---|---|---|---|
| **0: Foundations** | 1 | Repo, CI, Next.js + Tailwind + Prisma + Postgres, design tokens, PWA manifest + service worker, i18n scaffolding, deploy pipeline | Installable blank app with themed shell, dark mode |
| **1: Design system** | 2 | Build all core components (§3.3) + a `/design` gallery page; **high-fidelity mockups of the 25 core screens** reviewed before building them | Component gallery on phone + desktop |
| **2: Auth & onboarding** | 3 | Language → phone → OTP → role; profiles; install coach; push subscription | Sign in on a real phone, app installed |
| **3: Builder posting** | 4–5 | Sites with map picker, trade grid, post-job stepper, job list, job detail | Builder posts a real job in < 2 min |
| **4: Supply side** | 5–6 | Contractor KYC + team roster, job feed (list + map, nearby query), bid sheet, worker home; WhatsApp + push alerts on new jobs | Contractor gets a WhatsApp alert and bids |
| **5: Matching & engagement** | 7 | Bids list, team profile, accept bid, crew assignment, admin KYC queue + manual match | Full post → bid → accept loop |
| **6: On-site** | 8 | Check-in with GPS geofence + photo, offline queue, attendance views, milestone submit/approve | Check in on site with poor network |
| **7: Money** | 9–10 | Razorpay collect (advance/milestones), hold + release via Route, payouts via RazorpayX, invoices, earnings screens, webhooks with idempotency | Rupee moves end to end in Razorpay test mode |
| **8: Trust & polish** | 11 | Ratings, disputes, admin dashboard + payouts, empty states, skeletons, animations, accessibility pass, Malayalam/Hindi/Bengali copy review | Polished walkthrough |
| **9: Pilot hardening** | 12 | Playwright E2E on core flows, Lighthouse ≥ 90 (PWA, perf, a11y), Sentry, seed real trades/rates, onboard Phase-1 users | Live pilot in Kochi |

Team assumption: 1 full-stack lead (you) + 1 full-stack/frontend engineer + part-time designer (or you, using this design system). With one engineer, expect about 16–18 weeks.

---

## 8. Quality bar ("definition of done" per screen)
- Works at 360px (small Android) through desktop; tested on iPhone Safari (installed PWA) and Android Chrome
- All tap targets ≥ 44px; text meets WCAG AA contrast; usable with VoiceOver/TalkBack labels
- Light and dark mode
- Loading (skeleton), empty, error and offline states designed, not left blank
- Strings in all four languages, nothing hard-coded; layouts survive longer Malayalam strings
- Lighthouse mobile: Performance ≥ 85, Accessibility ≥ 95, PWA installable
- Money and status transitions covered by tests

---

## 9. Risks specific to the MVP build
| Risk | Mitigation |
|---|---|
| iOS PWA push limits | WhatsApp as the primary alert channel; push is a bonus |
| GPS spoofing on check-in | Layered signals (§4.6): geofence + face liveness + random spot checks + supervisor confirmation; trust score per team |
| Face matching errors (lighting, dust, helmets, skin-tone bias) | Never block pay on a face mismatch alone; mismatches go to supervisor/ops review; test on real crews before relying on it |
| Biometric data (DPDP Act) | Explicit consent in the worker's language, non-biometric alternative, embeddings only, encrypted, deleted on exit; lawyer review before launch |
| Razorpay Route/payout approval takes time | Apply for KYC and Route activation in week 1; use test mode until then |
| WhatsApp template approval delays | Submit message templates in week 1 |
| Indic text breaking layouts | Test with real Malayalam strings from Sprint 1; avoid fixed-width text containers |
| Scope creep | Anything not in §1 goes to a "later" list; the pilot decides priorities |

---

## 10. Week-1 checklist
1. [ ] Create the Next.js project, CI, staging deploy
2. [ ] Apply for Razorpay account + Route + RazorpayX activation
3. [ ] Register a WhatsApp Business API provider account; draft templates (new job alert, bid accepted, check-in reminder, payout sent)
4. [ ] Set up an MSG91 (or Firebase) OTP sender ID
5. [ ] Google Maps API key with domain restrictions
6. [ ] Finalise brand name, logo and colours; build the token file
7. [ ] Mock up B1, B3, B5, C2, C7 first. They define the product's feel
