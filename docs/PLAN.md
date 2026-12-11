# LabourNet: Execution Plan

**Problem:** Construction startups and small builders in Kerala struggle to find reliable labour. Today they rely on personal contractor networks that a new company doesn't have.

**Solution:** A marketplace where companies post labour requirements (scope, headcount by trade, timeline, pay model) and **contractors with teams, labour groups, or individual workers** apply or bid to fulfil them.

**Launch scope:** Kochi (Ernakulam district) first, then Thrissur, Kozhikode and Thiruvananthapuram.

> Cost figures below are rough planning estimates. Legal and regulatory points need sign-off from a Kerala labour lawyer and a CA before you rely on them.

---

## 0. Guiding principles

1. **Validate before you build.** Phase 1 runs on WhatsApp, Google Forms and a spreadsheet. Code comes after manual matching proves people will transact.
2. **Supply is the hard side.** Builders will post jobs for free. Getting reliable teams onboarded and showing up is where the business is won or lost.
3. **Earn the transaction.** Every feature should answer one question: *why would both sides keep transacting through us instead of calling each other directly?*
4. **Narrow first.** One city, 2–3 trades, a few dozen customers, then expand.

---

## Phase 1: Validation (Weeks 0–6)

**Goal:** Prove that builders will pay and contractors will take jobs through you. Cost: close to zero.

### 1.1 Customer discovery
| Who | How many | What to learn |
|---|---|---|
| Construction startups and small builders (Kochi) | 20–25 interviews | How they find labour today, cost of delays, what they pay contractors, would they pay a fee, payment terms they offer |
| Labour contractors (local and migrant-team leads) | 15–20 | How they find work, idle days per month, payment delays they face, smartphone/WhatsApp usage, language |
| Individual workers (at labour junctions, e.g. Perumbavoor, Aluva, Kaloor) | 20–30 | Daily wage by trade, how they get work, trust issues, phone usage |

Where to find them: CREDAI Kochi, builder groups on LinkedIn/Facebook, hardware/cement dealers (they know every builder), architects, and the morning labour junctions.

### 1.2 Concierge MVP (no app)
- A WhatsApp Business number plus a Google Form for job posting.
- You (the founders) match jobs to contractors **manually** from a spreadsheet of vetted contractors.
- Take a fee per placement (e.g. 5–8% of job value, or a flat fee per worker-day).
- Target: **10 completed jobs, 5 paying builders, 15 active contractors/teams.**

### 1.3 Things to measure
- Time to fill a request (target < 48 hrs)
- Fill rate (% of requested headcount actually showing up)
- No-show / mid-job drop-off rate
- Repeat requests from the same builder
- **Bypass rate:** how often a builder and contractor go direct after the first job

### 1.4 Decision gate
Proceed to build only if: builders repeat, at least some pay a fee without heavy persuasion, and you can fill requests within 2–3 days. If bypass is very high, rework the value proposition (see §5) before writing code.

---

## Phase 2: Company & Legal Setup (Weeks 4–10, parallel)

| Item | Notes |
|---|---|
| Company incorporation | Private Limited (better for fundraising). Founders' agreement with vesting. |
| GST registration | Needed for commission invoicing. |
| Startup India (DPIIT) and Kerala Startup Mission (KSUM) | Tax benefits, grants, KSUM incubation and seed support. |
| **Operating model decision** | **The most important legal choice. See below.** |
| Contracts | Platform T&Cs, builder agreement, contractor/partner agreement, worker consent forms. |
| Data protection | Worker KYC (Aadhaar, phone, photos) is personal data under the DPDP Act. Collect the minimum, take consent, encrypt, and limit access. |
| Insurance | Explore group accident cover for workers on placed jobs (a strong selling point and safety baseline). |

### The operating model decision
| Model | What it means | Pros | Cons |
|---|---|---|---|
| **A. Pure marketplace** | You connect; the contractor remains the employer and the builder pays the contractor | Light compliance, fast to start | Weak control over quality; bypass is easy |
| **B. Managed marketplace** | You collect payment from the builder into escrow and release it to contractors on milestones/attendance | Strong reason to stay on platform; you control the money flow | Need a payments partner; handling disputes |
| **C. Labour contractor / employer of record** | You employ or supply the workers yourself | Maximum control and margin | Heavy licensing (contract labour, inter-state migrant rules, PF/ESI, welfare board); slow and capital-heavy |

**Recommendation:** Start with **A in Phase 1** and move to **B** for the product. Avoid C until you have scale and legal muscle. Have a lawyer confirm obligations under the new Labour Codes, Kerala's inter-state migrant worker registration (Athidhi portal), and the Kerala Building and Other Construction Workers Welfare Board rules for each model.

---

## Phase 3: MVP Product Build (Weeks 8–20)

### 3.1 Users and channels
| User | Primary channel | Why |
|---|---|---|
| Builder / company | **Web app** (desktop and mobile web) | Office staff and site engineers; comfortable with web |
| Contractor / team lead | **Android app plus WhatsApp notifications** | Smartphone users, but need simple UI and local languages |
| Individual worker | **WhatsApp bot and/or voice/IVR**, minimal app | Low literacy, mixed languages (Malayalam, Hindi, Bengali, Odia, Assamese) |
| Ops team (you) | Admin panel | Verification, matching, disputes, payouts |

### 3.2 MVP feature list (must-haves only)

**Builder**
- Sign up, company profile (GST optional), add project sites with map location
- Post a requirement: trade(s), headcount per trade, start date, duration, working hours, **pay model** (daily wage / hourly / fixed per job / per sq ft), budget, food/stay provided?
- Receive and compare applications/bids (team size, rating, past jobs, price)
- Accept a bid, which creates an engagement
- Daily attendance view, milestone approval
- Pay via platform (UPI / netbanking), get GST invoice
- Rate the contractor/team

**Contractor / team lead**
- Phone OTP signup, KYC (ID, photo), team profile: members, trades, experience, home base
- Job feed filtered by trade and distance, with alerts on WhatsApp
- Apply at the posted rate or counter-bid
- Assign team members to a job
- Mark daily attendance (photo + GPS check-in at site)
- Track payments and payouts

**Individual worker**
- Register via WhatsApp/voice: name, trade, location, language
- Get job alerts, accept or decline
- Check-in at site, see payment status
- Can join a team or work solo

**Admin / ops**
- Verify KYC and contractors (manual approval)
- Manually match or push jobs to specific teams
- Disputes, refunds, payout approvals
- Basic metrics dashboard

**Not in MVP:** in-app chat (use WhatsApp), AI matching, credit/advances, insurance integration, material supply, multi-city.

### 3.3 Core user flow
```
Builder posts job ──► Matching (filters + ops nudge) ──► Contractors/workers notified (WhatsApp)
        │                                                        │
        │◄────────────── Applications / bids ◄───────────────────┘
        ▼
  Builder accepts ──► Builder pays advance/milestone into escrow
        ▼
  Work starts ──► Daily GPS+photo attendance ──► Milestone marked done
        ▼
  Builder approves ──► Payout to contractor (minus commission) ──► Mutual ratings
```

### 3.4 Suggested tech stack (small team, fast iteration)

> **Superseded:** the MVP is now a single responsive PWA. See [MVP_PLAN.md](MVP_PLAN.md) for the current stack, screens and sprint plan.

| Layer | Choice | Reason |
|---|---|---|
| Backend | **Node.js (NestJS) or Python (Django)**, a single well-structured codebase | Pick what your team knows; skip microservices |
| Database | **PostgreSQL + PostGIS** | Relational data plus distance queries for "jobs near me" |
| Builder web | **Next.js** | Fast web app, SEO for builder acquisition |
| Contractor app | **Flutter or React Native** (Android first) | Kerala is overwhelmingly Android |
| Admin panel | Retool / Appsmith, or a basic React admin | Don't hand-build ops tooling early |
| Auth | Phone OTP (MSG91 / Firebase Auth) | No passwords for workers |
| Messaging | **WhatsApp Business API** via a provider (Gupshup / Interakt / AiSensy) | Primary channel for supply side |
| Payments | **Razorpay** (Payment Links, Route for split settlements, RazorpayX for payouts) or Cashfree | Escrow-like flows and bulk payouts |
| KYC | DigiLocker / an Aadhaar-based KYC provider (e.g. Signzy, IDfy) | Do it manually at first; automate later |
| Maps | Google Maps Platform | Site location, distance, geofenced check-in |
| Hosting | AWS (Mumbai region) or GCP | Data residency in India |
| Localisation | i18n from day one: English, Malayalam, Hindi, Bengali | Retrofitting later is painful |

### 3.5 Core data model
```
Company ─┬─< Site ─< Job ─< JobRequirement (trade, headcount, rate, pay_model)
         │                │
         │                └─< Application/Bid >── Contractor/Team ─< TeamMember >── Worker
         │                                              │
         └─< Engagement (job + team, agreed price, status)
                  ├─< Milestone (amount, status, approved_at)
                  ├─< Attendance (worker, date, check_in geo/photo, check_out)
                  ├─< Payment (in: builder→escrow, out: escrow→contractor)
                  └─< Rating (both directions)

Worker / Contractor ─< KycDocument, Skill (trade, years, verified?)
Dispute (engagement, raised_by, status, resolution)
```

### 3.6 Build sequence (approx. 12 weeks, 2–3 engineers)
| Weeks | Deliverable |
|---|---|
| 1–2 | Data model, auth (OTP), builder signup, site and job posting, admin panel skeleton |
| 3–4 | Contractor app: signup, team profile, job feed, apply/bid. WhatsApp job alerts |
| 5–6 | Bid comparison and acceptance, engagement creation, admin matching tools |
| 7–8 | Attendance (GPS + photo), milestones |
| 9–10 | Payments: collection, escrow/split, payouts, invoices |
| 11 | Ratings, dispute flow, Malayalam/Hindi/Bengali localisation |
| 12 | QA, pilot with Phase 1 users, bug fixes |

---

## Phase 4: Go-to-Market (Kochi Pilot, Months 4–9)

### Supply side (do this first)
- **Field agents** at labour junctions and contractor hubs to register teams in person (paid per verified, active team).
- Partner with **existing small contractors**: pitch "steady work, faster payment, no chasing builders for money."
- Referral bonus for team leads who bring other teams.
- Target: **150 verified teams / 1,000+ workers** across 3 core trades before opening to builders widely.

### Demand side
- Direct sales to construction startups, interior firms and small builders (CREDAI members, architect referrals).
- Partnerships with **cement/steel/hardware dealers**, who are in touch with every builder.
- Offer: first job commission-free, plus a guaranteed replacement if a team no-shows.
- Target: **50 active builders**, 30% placing a repeat job each month.

### Starting trades (pick 2–3)
Masons + helpers, plasterers, tile/flooring workers, bar benders, shuttering carpenters, painters. Choose based on what Phase 1 interviews show is hardest to find.

---

## Phase 5: Revenue Model

| Stream | When | Rough sizing |
|---|---|---|
| Commission on job value (charged to builder) | MVP | 5–10% |
| Small platform fee on contractor payouts | Later, only if value is clear | 1–3% |
| Builder subscription (more postings, priority matching, compliance reports) | After PMF | ₹2–10k/month |
| Fast payout / working-capital advances to contractors | After payment data builds up | Interest/fee via NBFC partner |
| Worker insurance and other financial products | Later | Partner commissions |

**Example unit economics:** A 10-worker team for 20 days at ₹900/day is ₹1.8L job value. A 7% commission gives about ₹12.6k gross per job. Your CAC (field + sales) and ops cost per job must stay well below that.

---

## Anti-bypass strategy (make this a product principle)

Builders and contractors will be tempted to go direct after the first job. Reasons to stay on the platform:
1. **Payment protection:** builder money held in escrow; contractors guaranteed payment on approved milestones.
2. **Faster payouts** than builders' usual 30–60 day cycles.
3. **No-show replacement guarantee** for builders.
4. **Compliance done for them:** attendance records, migrant registration support, invoices, wage records.
5. **Reputation:** ratings and job history help contractors win more work, but only on-platform jobs count.
6. **Insurance** that covers only jobs booked through the platform.

---

## Phase 6: Scale (Months 10–24)
- Expand to Thrissur, Kozhikode, Thiruvananthapuram
- Smarter matching (reliability score, distance, skills, past ratings)
- Skill verification and certification (tie-ups with ITIs / skilling bodies)
- Financial products: advances, insurance, savings for workers
- Adjacent services: equipment rental, material procurement
- Raise a seed round on traction metrics

---

## Team (Phase 1–3)
| Role | Count | Notes |
|---|---|---|
| Founder: product/tech | 1 | Builds and owns the platform |
| Founder: operations/sales | 1 | Builder sales and contractor relations; must know the construction ground |
| Engineers | 1–2 | Full-stack + mobile (can be freelance initially) |
| Field / community agents | 2–3 | Multilingual (Hindi/Bengali essential) for supply onboarding |
| Part-time advisors | as needed | Labour lawyer, CA, an experienced Kerala builder |

---

## Budget (rough, first 9 months)
| Item | Estimate (₹) |
|---|---|
| Company setup, legal drafting, CA | 1–2 L |
| Product build (if mostly in-house; freelance top-up) | 4–10 L |
| Infra, WhatsApp API, SMS, maps, KYC | 1–2 L |
| Field agents and onboarding incentives | 4–6 L |
| Marketing and sales | 2–4 L |
| Contingency (no-show replacements, disputes) | 1–2 L |
| **Total** | **~13–26 L** |

Funding options: bootstrap the validation phase, then apply for a KSUM seed loan or grant, angel investors, and Startup India Seed Fund.

---

## Key metrics (track from day one)
- **Fill rate:** % of requested headcount actually deployed
- **Time to fill:** request → team confirmed
- **No-show and mid-job drop-off rate**
- **Repeat builder rate** (monthly)
- **GMV:** total job value through the platform
- **Take rate:** revenue ÷ GMV
- **Active teams** (worked at least 1 job in last 30 days)
- **Contractor payout time**
- **Bypass rate** (estimated via follow-up calls)

---

## Top risks and mitigations
| Risk | Mitigation |
|---|---|
| Disintermediation (bypass) | Escrow, guarantees, compliance, on-platform-only reputation and insurance |
| Unreliable supply / no-shows | Verified teams, reliability scoring, backup team pool, small deposits or penalties |
| Builders paying late | Advance or milestone escrow before work starts |
| Legal and labour compliance | Stay a marketplace (model A/B); lawyer review; don't become the employer early |
| Low digital literacy on supply side | WhatsApp/voice first, field agents, multilingual UX |
| Disputes on quality / measurement | Clear scope templates, milestone photos, ops-mediated resolution |
| Monsoon seasonality | Plan cash runway; push interior/finishing trades during monsoon |
| Worker safety incidents | Insurance, safety checklist in job posting, clear liability in T&Cs |

---

## Immediate next steps (next 2 weeks)
1. [ ] Write interview scripts for builders, contractors and workers
2. [ ] Book 10 builder and 10 contractor conversations in Kochi
3. [ ] Set up WhatsApp Business number + Google Form for job posts
4. [ ] Build a spreadsheet of contractors/teams (trade, size, location, rates, contact)
5. [ ] Attempt the first 2–3 manual placements
6. [ ] Book a consultation with a labour lawyer on the operating model
7. [ ] Decide co-founder roles (tech vs. ops/sales)
