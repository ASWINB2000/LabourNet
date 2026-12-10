import type { Prisma, PrismaClient } from "../generated/prisma/client";
import { addDays, dayToDate, istDay } from "../lib/dates";
import { trades } from "../lib/trades";
import type { TradeSlug } from "../lib/types";

/** Demo phone numbers (E.164). Dev OTP is 123456 when ALLOW_DEV_OTP=true. */
export const DEMO = {
  builder: "+919000000001",
  contractors: ["+919000000002", "+919000000003", "+919000000004", "+919000000005", "+919000000006"],
} as const;

/** Deterministic pseudo-random numbers, so the demo data is the same on every machine. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ago = (ms: number) => new Date(Date.now() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

interface SiteSeed {
  key: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  radiusM: number;
}

const SITES: SiteSeed[] = [
  { key: "s1", name: "Skyline Towers, Block B", area: "Kakkanad", address: "Seaport–Airport Rd, Kakkanad, Kochi 682030", lat: 10.0089, lng: 76.3487, radiusM: 200 },
  { key: "s2", name: "Palm Grove Villas", area: "Edappally", address: "Edappally–Pukkattupady Rd, Kochi 682024", lat: 10.0261, lng: 76.3085, radiusM: 200 },
  { key: "s3", name: "Marine Heights", area: "Fort Kochi", address: "Princess St, Fort Kochi, Kochi 682001", lat: 9.9658, lng: 76.2421, radiusM: 200 },
  { key: "s4", name: "Infopark Phase 2 Annex", area: "Infopark", address: "Infopark Rd, Kakkanad, Kochi 682042", lat: 10.0159, lng: 76.3419, radiusM: 200 },
  { key: "s5", name: "Lotus Residency", area: "Vyttila", address: "Vyttila Junction, Kochi 682019", lat: 9.9674, lng: 76.3207, radiusM: 200 },
  { key: "s6", name: "Backwater Villas, Phase 3", area: "Kaloor", address: "Kaloor–Kadavanthra Rd, Kochi 682017", lat: 9.9969, lng: 76.2995, radiusM: 200 },
  { key: "s7", name: "Periyar Industrial Yard", area: "Aluva", address: "Aluva–Perumbavoor Rd, Aluva 683101", lat: 10.1076, lng: 76.3516, radiusM: 250 },
  { key: "s8", name: "Hill Palace Residences", area: "Thrippunithura", address: "Hill Palace Rd, Thrippunithura 682301", lat: 9.9439, lng: 76.3489, radiusM: 200 },
];

interface BuilderSeed {
  key: string;
  phone: string;
  owner: string;
  company: string;
  gstin?: string;
  rating: number;
  verified: boolean;
  sites: string[];
}

const BUILDERS: BuilderSeed[] = [
  { key: "co1", phone: DEMO.builder, owner: "Anoop Menon", company: "Coastline Builders", gstin: "32AAACC1206D1ZM", rating: 4.7, verified: true, sites: ["s1", "s2"] },
  { key: "co2", phone: "+919000000011", owner: "Rahim Abdulla", company: "Malabar Infra Projects", rating: 4.4, verified: true, sites: ["s4", "s7"] },
  { key: "co3", phone: "+919000000012", owner: "Jacob Mathew", company: "Greenfield Homes", rating: 4.2, verified: false, sites: ["s5", "s6", "s8"] },
  { key: "co4", phone: "+919000000013", owner: "Divya Pillai", company: "Harbour View Constructions", rating: 4.8, verified: true, sites: ["s3"] },
  { key: "co5", phone: "+919000000014", owner: "George Kurian", company: "Backwater Villas Pvt Ltd", rating: 4.5, verified: true, sites: ["s6"] },
];
// Backwater Villas, Phase 3 belongs to co5; remove it from co3.
BUILDERS[2].sites = ["s5", "s8"];

type CrewSeed = [name: string, trade: TradeSlug, years: number, lang?: string];

interface TeamSeed {
  key: string;
  phone: string;
  name: string;
  lead: string;
  verified: boolean;
  rating: number;
  ratingCount: number;
  jobsDone: number;
  yearsExp: number;
  languages: string[];
  baseArea: string;
  baseLat: number;
  baseLng: number;
  showUp: number;
  crew: CrewSeed[];
}

const TEAMS: TeamSeed[] = [
  {
    key: "t1", phone: DEMO.contractors[0], name: "Rafiq's Masonry Crew", lead: "Rafiq Sheikh", verified: true, rating: 4.8, ratingCount: 41, jobsDone: 63, yearsExp: 9,
    languages: ["Hindi", "Malayalam"], baseArea: "Kakkanad", baseLat: 10.0159, baseLng: 76.3419, showUp: 0.96,
    crew: [["Rafiq Sheikh", "mason", 9, "HI"], ["Imran Ali", "mason", 6], ["Sahil Khan", "mason", 5], ["Dilshad Hussain", "mason", 4], ["Nasir Mondal", "mason", 4], ["Karim Sheikh", "mason", 3], ["Raju", "helper", 3], ["Babu", "helper", 2], ["Aslam", "helper", 2], ["Mintu", "helper", 1]],
  },
  {
    key: "t2", phone: DEMO.contractors[1], name: "Sundar & Team", lead: "Sundar Murugan", verified: true, rating: 4.6, ratingCount: 28, jobsDone: 44, yearsExp: 12,
    languages: ["Tamil", "Malayalam"], baseArea: "Thrikkakara", baseLat: 10.0235, baseLng: 76.329, showUp: 0.88,
    crew: [["Sundar Murugan", "mason", 12, "TA"], ["Karthik", "mason", 8], ["Velu", "mason", 7], ["Ganesan", "mason", 5], ["Selvam", "mason", 4], ["Murali", "helper", 3], ["Ravi", "helper", 2], ["Arun", "helper", 2]],
  },
  {
    key: "t3", phone: DEMO.contractors[2], name: "Bengal Tile Works", lead: "Abdul Karim", verified: false, rating: 4.3, ratingCount: 17, jobsDone: 26, yearsExp: 7,
    languages: ["Bengali", "Hindi"], baseArea: "Palarivattom", baseLat: 10.005, baseLng: 76.305, showUp: 0.79,
    crew: [["Abdul Karim", "tiler", 7, "BN"], ["Jahangir Alam", "tiler", 6], ["Sabbir Ahmed", "mason", 5], ["Rubel Hossain", "mason", 4], ["Anwar", "helper", 2], ["Selim", "helper", 1]],
  },
  {
    key: "t4", phone: DEMO.contractors[3], name: "Joseph Constructions Crew", lead: "Joseph Thomas", verified: true, rating: 4.9, ratingCount: 66, jobsDone: 112, yearsExp: 18,
    languages: ["Malayalam", "English"], baseArea: "Aluva", baseLat: 10.1076, baseLng: 76.3516, showUp: 0.98,
    crew: [["Joseph Thomas", "mason", 18, "ML"], ["Biju P", "mason", 14], ["Shaji", "mason", 11], ["Anand", "mason", 9], ["Sibi", "mason", 7], ["Jose", "plasterer", 12], ["Antony", "plasterer", 8], ["Rajesh", "helper", 5], ["Manu", "helper", 4], ["Vishnu", "helper", 3], ["Akhil", "helper", 2], ["Sreejith", "helper", 2]],
  },
  {
    key: "t5", phone: DEMO.contractors[4], name: "Anil Plastering Group", lead: "Anil Kumar", verified: true, rating: 4.5, ratingCount: 33, jobsDone: 51, yearsExp: 10,
    languages: ["Malayalam", "Hindi"], baseArea: "Kakkanad", baseLat: 10.01, baseLng: 76.36, showUp: 0.91,
    crew: [["Anil Kumar", "plasterer", 10, "ML"], ["Sunil", "plasterer", 8], ["Pradeep", "plasterer", 6], ["Rahul Yadav", "plasterer", 5], ["Dinesh", "mason", 5], ["Ajay Kumar", "mason", 4], ["Sanjay", "helper", 3], ["Vijay", "helper", 2], ["Deepak", "helper", 1]],
  },
];

const REVIEWS = [
  { stars: 5, text: "Turned up on time every morning and the finish on the block work was excellent. Would hire again." },
  { stars: 4, text: "Good crew, kept the site clean. Slightly behind on day 3 but caught up without extra cost." },
  { stars: 5, text: "Honest rates and no surprises. The team lead keeps attendance very sincere." },
];

interface JobSeed {
  key: string;
  builder: string;
  site: string;
  title: string;
  reqs: [TradeSlug, number, number][]; // trade, headcount, rate in rupees
  start: number; // days from today
  end: number;
  hours: number;
  status: "OPEN" | "BIDDING" | "CONFIRMED" | "IN_PROGRESS";
  food: boolean;
  stay: boolean;
  tools: boolean;
  notes?: string;
  postedMsAgo: number;
  bids?: { team: string; rate: number; crew: number; note: string }[];
  engagement?: { team: string; crew: number };
  invitedTeam?: string;
}

const JOBS: JobSeed[] = [
  {
    key: "j1", builder: "co1", site: "s1", title: "Block masonry and plastering, Tower B",
    reqs: [["mason", 6, 1000], ["helper", 4, 800]], start: 4, end: 18, hours: 8, status: "BIDDING", food: true, stay: false, tools: true,
    notes: "Floors 4 to 6. Material is on site. Safety harness and helmets provided.", postedMsAgo: 12 * MIN,
    bids: [
      { team: "t1", rate: 950, crew: 10, note: "We can start on the 14th with all 10. Own trowels, lines and levels." },
      { team: "t2", rate: 900, crew: 8, note: "Experienced in high-rise block work. Can add 2 more helpers if needed." },
      { team: "t3", rate: 1050, crew: 6, note: "Specialists in finishing and tiling. Can also do plastering after block work." },
      { team: "t4", rate: 1100, crew: 12, note: "Largest crew on the list. Safety-trained, with a site supervisor on every job." },
      { team: "t5", rate: 850, crew: 9, note: "Best price for plaster and putty work. Machine plastering available at extra cost." },
    ],
  },
  {
    key: "j2", builder: "co1", site: "s2", title: "Villa floor tiling, Phase 1",
    reqs: [["tiler", 6, 1050], ["helper", 4, 800]], start: -2, end: 10, hours: 8, status: "IN_PROGRESS", food: false, stay: true, tools: false,
    notes: "Vitrified tiles, 2x2 ft. Skirting included.", postedMsAgo: 5 * DAY,
    engagement: { team: "t3", crew: 6 },
  },
  {
    key: "j3", builder: "co1", site: "s1", title: "Bar bending, podium slab",
    reqs: [["bar-bender", 8, 950], ["helper", 4, 800]], start: 6, end: 14, hours: 9, status: "CONFIRMED", food: true, stay: false, tools: true,
    postedMsAgo: 2 * DAY,
    bids: [
      { team: "t4", rate: 950, crew: 12, note: "We bring our own bending tables." },
      { team: "t1", rate: 980, crew: 8, note: "Can start on day one." },
      { team: "t2", rate: 1000, crew: 8, note: "Experienced with podium slabs." },
    ],
    engagement: { team: "t4", crew: 12 },
  },
  {
    key: "j4", builder: "co2", site: "s4", title: "Compound wall and gate pillars",
    reqs: [["mason", 4, 1050], ["helper", 3, 800]], start: 5, end: 12, hours: 8, status: "BIDDING", food: false, stay: false, tools: true, postedMsAgo: HOUR,
    bids: [
      { team: "t2", rate: 1000, crew: 7, note: "Done many compound walls in Kakkanad." },
      { team: "t4", rate: 1050, crew: 7, note: "Crew available from the 15th." },
    ],
  },
  {
    key: "j5", builder: "co3", site: "s5", title: "Interior painting, 24 flats",
    reqs: [["painter", 10, 900]], start: 8, end: 31, hours: 8, status: "BIDDING", food: true, stay: true, tools: false, postedMsAgo: 3 * HOUR,
    bids: [
      { team: "t3", rate: 880, crew: 10, note: "Putty and two coats, we bring rollers." },
      { team: "t5", rate: 900, crew: 9, note: "Can add a few painters from our network." },
    ],
  },
  {
    key: "j6", builder: "co4", site: "s3", title: "Electrical conduit and wiring, Level 2",
    reqs: [["electrician", 3, 1100], ["helper", 2, 800]], start: 7, end: 16, hours: 8, status: "BIDDING", food: false, stay: false, tools: true, postedMsAgo: 22 * HOUR,
    bids: [{ team: "t4", rate: 1100, crew: 5, note: "Licensed electricians on our team." }],
  },
  {
    key: "j7", builder: "co5", site: "s6", title: "Bathroom plumbing, 12 villas",
    reqs: [["plumber", 4, 1000], ["helper", 2, 800]], start: 9, end: 26, hours: 8, status: "BIDDING", food: true, stay: false, tools: false, postedMsAgo: 26 * HOUR,
    bids: [
      { team: "t5", rate: 980, crew: 6, note: "We subcontract certified plumbers." },
      { team: "t2", rate: 1000, crew: 6, note: "Happy to do a site visit first." },
    ],
  },
  {
    key: "j8", builder: "co2", site: "s7", title: "Shuttering and formwork, ground slab",
    reqs: [["carpenter", 6, 1150], ["helper", 4, 800]], start: 11, end: 20, hours: 9, status: "OPEN", food: false, stay: true, tools: true, postedMsAgo: 2 * DAY,
  },
  {
    key: "j9", builder: "co3", site: "s8", title: "Terrace waterproofing and screed",
    reqs: [["mason", 3, 1000], ["helper", 3, 750]], start: 10, end: 17, hours: 8, status: "BIDDING", food: true, stay: false, tools: false, postedMsAgo: 4 * HOUR,
    bids: [{ team: "t3", rate: 950, crew: 6, note: "Waterproofing specialists." }],
  },
  {
    key: "j10", builder: "co1", site: "s1", title: "Plastering touch-ups, Tower A",
    reqs: [["plasterer", 3, 900], ["helper", 2, 800]], start: 3, end: 8, hours: 8, status: "OPEN", food: true, stay: false, tools: true,
    notes: "Rebooking Rafiq's crew after the last block job.", postedMsAgo: 40 * MIN, invitedTeam: "t1",
  },
];

/** Past (completed) work per team: [builder, site, title, daysAgoEnd, lengthDays, crewCount]. */
const PAST: Record<string, [string, string, string, number, number, number][]> = {
  t1: [
    ["co1", "s1", "Block work, Tower A podium", 12, 6, 8],
    ["co1", "s2", "Compound wall, Palm Grove", 30, 5, 7],
    ["co2", "s4", "Retaining wall, Infopark Annex", 52, 6, 8],
  ],
  t2: [
    ["co1", "s1", "Terrace brickwork, Block A", 18, 5, 7],
    ["co3", "s5", "Masonry, Lotus Residency", 38, 6, 6],
  ],
  t3: [
    ["co1", "s2", "Bathroom tiling, Villa 4 to 8", 22, 5, 6],
    ["co4", "s3", "Lobby floor tiling", 47, 6, 6],
  ],
  t4: [
    ["co1", "s1", "Slab shuttering and bar work", 9, 6, 10],
    ["co2", "s7", "Warehouse block walls", 33, 6, 11],
    ["co5", "s6", "Villa blockwork, Phase 2", 58, 5, 10],
  ],
  t5: [
    ["co1", "s2", "Internal plastering, Villas 1 to 6", 15, 6, 8],
    ["co3", "s8", "Putty and plaster, Hill Palace", 41, 5, 7],
  ],
};

/** Drops every row (used by the seed and by the test suites). Keeps the migrations table. */
export async function truncateAll(prisma: PrismaClient) {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (!rows.length) return;
  const list = rows.map((r) => `"${r.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export async function seedTrades(prisma: PrismaClient) {
  const icons: Record<string, string> = {
    mason: "mason", helper: "helper", plasterer: "plasterer", tiler: "tiler", "bar-bender": "bar-bender",
    carpenter: "carpenter", painter: "painter", electrician: "electrician", plumber: "plumber",
  };
  for (const [i, t] of trades.entries()) {
    await prisma.trade.upsert({
      where: { id: t.id },
      update: {},
      create: { id: t.id, slug: t.slug, nameEn: t.nameEn, nameMl: t.nameMl, nameHi: t.nameHi, nameBn: t.nameBn, icon: icons[t.slug], sortOrder: i },
    });
  }
}

/**
 * Demo data: Coastline Builders (builder +91 90000 00001), five contractor teams (+91 90000 00002..06),
 * four other builders, open jobs from the original mocks, past work with presence history.
 */
export async function seedDemo(prisma: PrismaClient) {
  const rand = rng(20261210);
  const today = istDay();
  await seedTrades(prisma);

  // ---- builders, companies, sites
  const siteIds: Record<string, string> = {};
  const companyIds: Record<string, string> = {};
  const builderUserIds: Record<string, string> = {};
  for (const b of BUILDERS) {
    const user = await prisma.user.create({ data: { phone: b.phone, name: b.owner, role: "BUILDER" } });
    builderUserIds[b.key] = user.id;
    const company = await prisma.company.create({
      data: { ownerId: user.id, name: b.company, gstin: b.gstin, city: "Kochi", rating: b.rating, verified: b.verified },
    });
    companyIds[b.key] = company.id;
    for (const sk of b.sites) {
      const s = SITES.find((x) => x.key === sk)!;
      const site = await prisma.site.create({
        data: { companyId: company.id, name: s.name, area: s.area, address: s.address, lat: s.lat, lng: s.lng, radiusM: s.radiusM },
      });
      siteIds[sk] = site.id;
    }
  }

  // ---- teams, workers
  const teamIds: Record<string, string> = {};
  const leadUserIds: Record<string, string> = {};
  const workerIds: Record<string, string[]> = {};
  let phoneSeq = 0;
  for (const t of TEAMS) {
    const user = await prisma.user.create({ data: { phone: t.phone, name: t.lead, role: "CONTRACTOR" } });
    leadUserIds[t.key] = user.id;
    const team = await prisma.team.create({
      data: {
        leadId: user.id, name: t.name, kycStatus: t.verified ? "APPROVED" : "PENDING", baseLat: t.baseLat, baseLng: t.baseLng,
        baseArea: t.baseArea, trades: [...new Set(t.crew.map((c) => c[1]))], crewSize: t.crew.length, yearsExp: t.yearsExp, languages: t.languages, rating: t.rating,
        ratingCount: t.ratingCount, jobsDone: t.jobsDone,
      },
    });
    teamIds[t.key] = team.id;
    workerIds[t.key] = [];
    for (const [i, [name, trade, years]] of t.crew.entries()) {
      phoneSeq += 1;
      const w = await prisma.worker.create({
        data: {
          userId: i === 0 ? user.id : undefined,
          name,
          phone: i === 0 ? t.phone : `+9198470${String(10000 + phoneSeq).slice(-5)}`,
          tradeId: trade,
          yearsExp: years,
          kycStatus: i % 3 === 2 ? "PENDING" : "APPROVED",
          idVerified: i % 3 !== 2,
          athidhiVerified: i % 2 === 0 && trade !== "mason" ? true : i % 4 === 1,
          available: !(i === t.crew.length - 1 && t.key === "t2"),
        },
      });
      await prisma.teamMember.create({ data: { teamId: team.id, workerId: w.id } });
      workerIds[t.key].push(w.id);
    }
  }

  const createJob = async (j: JobSeed) =>
    prisma.job.create({
      data: {
        companyId: companyIds[j.builder],
        siteId: siteIds[j.site],
        title: j.title,
        description: j.notes,
        startDate: dayToDate(addDays(today, j.start)),
        endDate: dayToDate(addDays(today, j.end)),
        hoursPerDay: j.hours,
        payModel: "PER_DAY",
        status: j.status,
        foodProvided: j.food,
        stayProvided: j.stay,
        toolsProvided: j.tools,
        invitedTeamId: j.invitedTeam ? teamIds[j.invitedTeam] : undefined,
        createdAt: ago(j.postedMsAgo),
        requirements: { create: j.reqs.map(([tradeId, headcount, rate]) => ({ tradeId, headcount, rate: rate * 100 })) },
      },
    });

  const presenceRows: Prisma.PresenceCheckCreateManyInput[] = [];

  const site = (key: string) => SITES.find((s) => s.key === key)!;
  const jitter = (n: number) => (rand() - 0.5) * n;

  // ---- current jobs, bids, engagements
  for (const j of JOBS) {
    const job = await createJob(j);
    const accepted = j.engagement?.team;
    for (const b of j.bids ?? []) {
      await prisma.bid.create({
        data: {
          jobId: job.id, teamId: teamIds[b.team], amount: b.rate * 100, crewSize: b.crew, note: b.note,
          kind: b.rate === Math.max(...j.reqs.map((r) => r[2])) ? "APPLY" : "OFFER",
          status: accepted ? (accepted === b.team ? "ACCEPTED" : "REJECTED") : "PENDING",
          createdAt: ago(j.postedMsAgo / 2 + rand() * 20 * MIN),
        },
      });
    }
    if (j.engagement) {
      const e = j.engagement;
      const bid = j.bids?.find((b) => b.team === e.team);
      const rate = bid?.rate ?? Math.max(...j.reqs.map((r) => r[2]));
      const crewIds = workerIds[e.team].slice(0, e.crew);
      const eng = await prisma.engagement.create({
        data: {
          jobId: job.id, teamId: teamIds[e.team], agreedAmount: rate * 100, crewSize: crewIds.length,
          crew: { create: crewIds.map((workerId) => ({ workerId })) },
          milestones: { create: [{ title: "Milestone 1", amount: 5_000_000 }, { title: "Final handover", amount: 8_000_000 }] },
        },
      });
      if (j.status === "IN_PROGRESS") {
        const s = site(j.site);
        // Started two days ago: everyone came on days 1 and 2, five of six today.
        for (let d = j.start; d <= 0; d++) {
          const day = addDays(today, d);
          const presentToday = d === 0 ? crewIds.slice(0, Math.max(1, crewIds.length - 1)) : crewIds;
          for (const workerId of presentToday) {
            const at = new Date(`${day}T03:${String(15 + Math.floor(rand() * 40)).padStart(2, "0")}:00.000Z`); // ~8:45-9:30 IST
            const ll = { lat: s.lat + jitter(0.0006), lng: s.lng + jitter(0.0006) };
            presenceRows.push({ engagementId: eng.id, workerId, kind: "CHECK_IN", date: dayToDate(day), at: d === 0 ? new Date(Math.min(at.getTime(), Date.now() - 5 * MIN)) : at, ...ll, accuracyM: 12 + Math.round(rand() * 20), insideGeofence: true, method: "gps" });
          }
        }
      }
    }
  }

  // ---- past completed work with presence history (drives show-up rates)
  for (const t of TEAMS) {
    for (const [bk, sk, title, daysAgoEnd, len, crewN] of PAST[t.key]) {
      const startDay = addDays(today, -(daysAgoEnd + len - 1));
      const endDay = addDays(today, -daysAgoEnd);
      const crewIds = workerIds[t.key].slice(0, Math.min(crewN, workerIds[t.key].length));
      const job = await prisma.job.create({
        data: {
          companyId: companyIds[bk], siteId: siteIds[sk], title, startDate: dayToDate(startDay), endDate: dayToDate(endDay),
          hoursPerDay: 8, payModel: "PER_DAY", status: "COMPLETED", foodProvided: true, toolsProvided: true,
          createdAt: dayToDate(addDays(startDay, -4)),
          requirements: { create: [{ tradeId: t.crew[0][1], headcount: crewIds.length, rate: 95000 }] },
        },
      });
      const eng = await prisma.engagement.create({
        data: {
          jobId: job.id, teamId: teamIds[t.key], agreedAmount: 95000, crewSize: crewIds.length,
          completedAt: dayToDate(endDay), createdAt: dayToDate(addDays(startDay, -2)),
          crew: { create: crewIds.map((workerId) => ({ workerId })) },
        },
      });
      await prisma.bid.create({
        data: { jobId: job.id, teamId: teamIds[t.key], amount: 95000, crewSize: crewIds.length, status: "ACCEPTED", createdAt: dayToDate(addDays(startDay, -3)) },
      });
      const s = site(sk);
      for (let d = 0; d < len; d++) {
        const day = addDays(startDay, d);
        for (const workerId of crewIds) {
          if (rand() > t.showUp) continue;
          const ll = { lat: s.lat + jitter(0.0006), lng: s.lng + jitter(0.0006) };
          const inAt = new Date(`${day}T03:${String(20 + Math.floor(rand() * 30)).padStart(2, "0")}:00.000Z`);
          const outAt = new Date(`${day}T12:${String(10 + Math.floor(rand() * 40)).padStart(2, "0")}:00.000Z`);
          presenceRows.push({ engagementId: eng.id, workerId, kind: "CHECK_IN", date: dayToDate(day), at: inAt, ...ll, accuracyM: 15, insideGeofence: true, method: "gps" });
          presenceRows.push({ engagementId: eng.id, workerId, kind: "CHECK_OUT", date: dayToDate(day), at: outAt, ...ll, accuracyM: 18, insideGeofence: true, method: "gps" });
        }
      }
      const review = REVIEWS[Math.floor(rand() * REVIEWS.length)];
      await prisma.rating.create({
        data: {
          engagementId: eng.id, fromUserId: builderUserIds[bk], toUserId: leadUserIds[t.key],
          stars: review.stars, comment: review.text, tags: ["On time"], createdAt: dayToDate(endDay),
        },
      });
    }
  }
  await prisma.presenceCheck.createMany({ data: presenceRows });

  // ---- notifications
  const j1 = await prisma.job.findFirstOrThrow({ where: { title: JOBS[0].title } });
  await prisma.notification.createMany({
    data: [
      { userId: builderUserIds.co1, type: "BID_RECEIVED", title: "New bid on Block masonry and plastering", body: "Anil Plastering Group bid ₹850/day for 9 workers.", href: `/b/jobs/${j1.id}/bids`, createdAt: ago(9 * MIN) },
      { userId: builderUserIds.co1, type: "BID_RECEIVED", title: "New bid on Block masonry and plastering", body: "Rafiq's Masonry Crew bid ₹950/day for 10 workers.", href: `/b/jobs/${j1.id}/bids`, createdAt: ago(20 * MIN) },
      { userId: leadUserIds.t1, type: "JOB_INVITED", title: "Coastline Builders invited you", body: "Plastering touch-ups, Tower A. They want to rebook your team.", href: "/c", createdAt: ago(40 * MIN) },
    ],
  });
}

/** Wipes the database and loads the demo data. */
export async function resetAndSeed(prisma: PrismaClient) {
  await truncateAll(prisma);
  await seedDemo(prisma);
}
