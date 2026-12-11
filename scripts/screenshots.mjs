// Captures every screen at iPhone 15 (light + dark) and desktop 1440x900 (light).
//
//   npm run build:shots   (fake face engine build in .next-shots; needs the dev database: npm run db:dev)
//   node scripts/screenshots.mjs            # starts `next start` on :3100 if nothing is listening
//   BASE_URL=http://localhost:3000 node scripts/screenshots.mjs
//   ONLY=c-feed node scripts/screenshots.mjs   # substring filter on output names
//
// Output: docs/screenshots/<screen>-<device>-<scheme>.png (desktop: .jpg)
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = process.env.PORT ?? "3100";
const BASE = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const OUT = fileURLToPath(new URL("../docs/screenshots/", import.meta.url));
const ONLY = process.env.ONLY;
mkdirSync(OUT, { recursive: true });

const IPHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
};
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Photon answers are fetched once with curl and replayed, so the shots do not wait on slow
// first connections (the browser shares one egress proxy with a few hundred tile requests).
const photonDir = join(tmpdir(), "labournet-photon");
mkdirSync(photonDir, { recursive: true });
const photonCache = new Map();
function photon(url) {
  if (photonCache.has(url)) return photonCache.get(url);
  const file = join(photonDir, createHash("sha1").update(url).digest("hex") + ".json");
  let body;
  if (existsSync(file)) {
    body = readFileSync(file, "utf8");
  } else {
    try {
      body = execFileSync("curl", ["-s", "--max-time", "25", url], { encoding: "utf8" });
      if (!body.startsWith("{")) throw new Error("no json");
      writeFileSync(file, body);
    } catch {
      body = '{"type":"FeatureCollection","features":[]}'; // Photon unreachable: shots show the fallback states
    }
  }
  photonCache.set(url, body);
  return body;
}

/** Wait for every MapLibre map on the page to finish loading tiles (MapView sets data-map-state). */
async function mapsIdle(page, { expect = true, timeout = 25000 } = {}) {
  if (expect) {
    await page.waitForSelector("[data-map-state]", { timeout }).catch(() => {});
  }
  await page
    .waitForFunction(
      () => [...document.querySelectorAll("[data-map-state]")].every((el) => ["idle", "fallback"].includes(el.dataset.mapState)),
      undefined,
      { timeout },
    )
    .catch(() => console.warn("  ! maps did not reach idle"));
  await wait(900); // marker springs + label fade
}

// --- database, sessions and server ---
// The shots run against labournet_test with the demo seed, signed in by inserting a session row
// (the dev OTP code is disabled in production builds, and `next start` is a production server).
const DB_URL = process.env.SCREENSHOT_DATABASE_URL ?? process.env.TEST_DATABASE_URL ?? "postgresql://postgres@localhost:5432/labournet_test";
if (!/_test\b/.test(DB_URL)) throw new Error("Screenshots reset the database: use a *_test database");
const pg = new (require("pg").Client)({ connectionString: DB_URL });

// The shots run the fake face engine (camera-free). The key only protects demo embeddings in the test database.
const FACE_KEY = Buffer.alloc(32, 7).toString("base64");

const PHONE = {
  builder: "+919000000001", // Coastline Builders
  rafiq: "+919000000002", // Rafiq's Masonry Crew: invited to a rebook job
  karim: "+919000000004", // Bengal Tile Works: confirmed on Palm Grove Villas
  newBuilder: "+919555000001",
  newContractor: "+919555000002",
};
const AT = {
  skyline: { latitude: 10.0089, longitude: 76.3487 },
  palmGrove: { latitude: 10.0261, longitude: 76.3085 },
};
const near = (p, dLat = 0.00034) => ({ ...p, latitude: p.latitude + dLat, accuracy: 18 });
const far = (p) => ({ ...p, latitude: p.latitude - 0.0108, accuracy: 20 });

async function sessionFor(phone) {
  const token = randomBytes(32).toString("base64url");
  const { rows } = await pg.query('SELECT id FROM "User" WHERE phone = $1', [phone]);
  if (!rows[0]) throw new Error(`no user ${phone}`);
  await pg.query('INSERT INTO "Session" (id, "userId", "tokenHash", "expiresAt", "lastSeenAt") VALUES ($1,$2,$3,now() + interval \'30 days\',now())', [
    randomBytes(12).toString("hex"),
    rows[0].id,
    createHash("sha256").update(token).digest("hex"),
  ]);
  return token;
}

let server;
async function isUp() {
  try {
    return (await fetch(BASE + "/offline")).ok;
  } catch {
    return false;
  }
}
async function ensureServer() {
  if (await isUp()) return;
  console.log("starting next start on", PORT);
  server = spawn("npx", ["next", "start", "-p", PORT], {
    stdio: "ignore",
    detached: true,
    env: { ...process.env, DATABASE_URL: DB_URL, AUTH_SECRET: "screenshots-secret", NEXT_DIST_DIR: ".next-shots", FACE_ENCRYPTION_KEY: FACE_KEY, CRON_SECRET: "screenshots-cron" },
  });
  for (let i = 0; i < 80; i++) {
    if (await isUp()) return;
    await wait(500);
  }
  throw new Error("server did not start (run `npm run build:shots` first)");
}

console.log("resetting", DB_URL.replace(/\/\/.*@/, "//"));
execFileSync("npx", ["tsx", "tests/helpers/reset-db.ts"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: DB_URL } });
execFileSync("npx", ["tsx", "--conditions", "react-server", "tests/helpers/screenshot-demo.ts"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: DB_URL, FACE_ENCRYPTION_KEY: FACE_KEY } });
await pg.connect();
// Two accounts with no onboarding yet, for the onboarding screens.
for (const [phone, role] of [[PHONE.newBuilder, "BUILDER"], [PHONE.newContractor, "CONTRACTOR"]]) {
  await pg.query('DELETE FROM "User" WHERE phone = $1', [phone]);
  await pg.query('INSERT INTO "User" (id, phone, role, locale, "createdAt") VALUES ($1,$2,$3::"Role",\'en\',now())', [randomBytes(12).toString("hex"), phone, role]);
}
const jobId = async (title) => (await pg.query('SELECT id FROM "Job" WHERE title ILIKE $1 LIMIT 1', [`${title}%`])).rows[0]?.id;
const J = {
  masonry: await jobId("Block masonry"),
  tiling: await jobId("Villa floor tiling"),
  slab: await jobId("Bar bending"),
};

// A believable "site photo" for the check-in flow.
const photo = await sharp(
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ec9e2"/><stop offset="1" stop-color="#f6e3c8"/></linearGradient></defs>
  <rect width="900" height="560" fill="url(#s)"/>
  <rect x="80" y="170" width="300" height="390" fill="#b8a99a"/><rect x="420" y="90" width="260" height="470" fill="#a8998a"/>
  <g fill="#6b5f54" opacity=".5">${Array.from({ length: 28 }, (_, i) => `<rect x="${95 + (i % 4) * 70}" y="${185 + Math.floor(i / 4) * 52}" width="48" height="34"/>`).join("")}</g>
  <rect x="0" y="480" width="900" height="80" fill="#8c7b66"/>
  <g fill="#c2410c">${[150, 260, 360, 470, 580, 690].map((x) => `<circle cx="${x}" cy="440" r="22"/><rect x="${x - 20}" y="462" width="40" height="70" rx="12"/>`).join("")}</g>
</svg>`),
)
  .png()
  .toBuffer();

// --- shots ---
const shots = []; // { name, device, scheme, run(page), opts: { as, geo } }
// opts.as: persona key of PHONE (omit for signed out); opts.geo: a geolocation, or "denied"
const add = (name, device, schemes, run, opts = {}) =>
  schemes.forEach((scheme) => shots.push({ name, device, scheme, run, opts }));

const goto = (path, { maps = false } = {}) => async (page) => {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await wait(1000);
  if (maps) await mapsIdle(page);
};
const both = (name, path, as, { maps = false, geo } = {}) => {
  add(name, "iphone", ["light", "dark"], goto(path, { maps }), { as, geo });
  add(name, "desktop", ["light"], goto(path, { maps }), { as, geo });
};

// Signed out
add("welcome", "iphone", ["light", "dark"], goto("/"));
add("welcome", "desktop", ["light"], goto("/"));
add("login-phone", "iphone", ["light", "dark"], async (page) => {
  await goto("/login")(page);
  await page.getByLabel("Mobile number").fill("90000 00001");
  await wait(300);
});
add("login-otp", "iphone", ["light", "dark"], async (page) => {
  await goto("/login/otp?phone=%2B919000000001")(page);
  await page.getByLabel("6-digit code").fill("123");
  await wait(400);
});
add("login-phone", "desktop", ["light"], goto("/login"));
add("design", "iphone", ["light", "dark"], goto("/design"));
add("design", "desktop", ["light"], goto("/design"));
add("offline", "iphone", ["light"], goto("/offline"));

// Onboarding (fresh accounts)
add("onboarding-company", "iphone", ["light", "dark"], async (page) => {
  await goto("/onboarding/company")(page);
  await mapsIdle(page, { expect: false });
}, { as: "newBuilder" });
add("onboarding-team", "iphone", ["light", "dark"], async (page) => {
  await goto("/onboarding/team")(page);
  await page.getByRole("button", { name: /^Mason/ }).click().catch(() => {});
  await wait(500);
}, { as: "newContractor" });

// Builder
both("b-home", "/b", "builder");
add("b-jobs", "iphone", ["light", "dark"], goto("/b/jobs"), { as: "builder" });
add("b-jobs", "desktop", ["light"], goto("/b/jobs"), { as: "builder" });
add("b-jobs-completed", "iphone", ["light"], async (page) => {
  await goto("/b/jobs")(page);
  await page.getByRole("radio", { name: /Completed/ }).click();
  await wait(500);
}, { as: "builder" });
add("b-account", "iphone", ["light", "dark"], goto("/b/account"), { as: "builder" });
add("notifications", "iphone", ["light", "dark"], goto("/b/notifications"), { as: "builder" });
add("notifications", "iphone", ["light"], goto("/c/notifications"), { as: "rafiq" }); // saved as c-notifications below

// Post a job
const startPost = async (page) => {
  await goto("/b/post")(page);
  await page.getByRole("button", { name: /^Mason/ }).click();
  await wait(400);
};
add("b-post", "iphone", ["light", "dark"], startPost, { as: "builder" });
add("b-post", "desktop", ["light"], startPost, { as: "builder" });
const toSiteStep = async (page) => {
  await startPost(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await wait(700);
  await mapsIdle(page);
};
add("b-post-site", "iphone", ["light", "dark"], toSiteStep, { as: "builder" });
add("b-post-site", "desktop", ["light"], toSiteStep, { as: "builder" });
add("b-post-pay", "iphone", ["dark"], async (page) => {
  await startPost(page);
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Continue" }).click();
    await wait(500);
  }
}, { as: "builder" });
add("b-post-extras", "iphone", ["light"], async (page) => {
  await startPost(page);
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Continue" }).click();
    await wait(500);
  }
}, { as: "builder" });
const openPicker = async (page) => {
  await toSiteStep(page);
  await page.getByRole("button", { name: /Add new site/ }).click();
  await wait(900);
  await mapsIdle(page);
  await page.waitForFunction(() => document.querySelector("[aria-live=polite] .text-headline"), undefined, { timeout: 12000 }).catch(() => {});
  await wait(500);
};
add("b-site-picker", "iphone", ["light", "dark"], openPicker, { as: "builder" });
add("b-site-picker", "desktop", ["light"], openPicker, { as: "builder" });
add("b-site-picker-search", "iphone", ["light"], async (page) => {
  await openPicker(page);
  await page.getByRole("searchbox", { name: /Search for a site/ }).fill("Infopark");
  await page.waitForSelector("[role=option]", { timeout: 12000 }).catch(() => {});
  await wait(600);
}, { as: "builder" });

// Bids
const bidsPath = () => `/b/jobs/${J.masonry}/bids`;
add("b-bids", "iphone", ["light", "dark"], (p) => goto(bidsPath(), { maps: true })(p), { as: "builder" });
add("b-bids", "desktop", ["light"], (p) => goto(bidsPath(), { maps: true })(p), { as: "builder" });
add("b-bids-sheet", "iphone", ["light", "dark"], async (page) => {
  await goto(bidsPath())(page);
  await page.getByRole("button", { name: /View profile of Rafiq/ }).click();
  await wait(1100);
}, { as: "builder" });
add("b-bids-price", "desktop", ["light"], async (page) => {
  await goto(bidsPath())(page);
  await page.getByRole("radio", { name: "Price" }).click();
  await wait(600);
}, { as: "builder" });

// Contractor
both("c-feed", "/c", "rafiq");
add("c-job-sheet", "iphone", ["light", "dark"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).first().click();
  await wait(1100);
  await mapsIdle(page);
}, { as: "rafiq" });
add("c-job-sheet", "desktop", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).first().click();
  await wait(900);
  await mapsIdle(page);
}, { as: "rafiq" });
add("c-offer-sheet", "iphone", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).first().click();
  await wait(900);
  await page.getByRole("button", { name: "Make an offer" }).click();
  await wait(700);
}, { as: "rafiq" });
const openMap = async (page) => {
  await goto("/c")(page);
  await page.getByRole("radio", { name: "Map" }).click();
  await wait(600);
  await mapsIdle(page);
};
add("c-map", "iphone", ["light", "dark"], openMap, { as: "rafiq", geo: near(AT.skyline, 0.012) });
add("c-map", "desktop", ["light"], openMap, { as: "rafiq", geo: near(AT.skyline, 0.012) });
const selectMarker = async (page) => {
  await openMap(page);
  await page.getByRole("button", { name: /Compound wall.*per day/ }).first().click();
  await wait(900);
  await mapsIdle(page);
};
add("c-map-selected", "iphone", ["light", "dark"], selectMarker, { as: "rafiq", geo: near(AT.skyline, 0.012) });
add("c-map-selected", "desktop", ["light"], selectMarker, { as: "rafiq", geo: near(AT.skyline, 0.012) });
add("c-bids", "iphone", ["light", "dark"], goto("/c/bids"), { as: "rafiq" });
add("c-team", "iphone", ["light", "dark"], goto("/c/team"), { as: "rafiq" });
add("c-team", "desktop", ["light"], goto("/c/team"), { as: "rafiq" });
add("c-team-add", "iphone", ["light"], async (page) => {
  await goto("/c/team")(page);
  await page.getByRole("button", { name: /Add worker/ }).first().click();
  await wait(900);
}, { as: "rafiq" });
add("c-profile", "iphone", ["light", "dark"], goto("/c/profile"), { as: "rafiq" });

// Today (Bengal Tile Works at Palm Grove Villas)
const inside = near(AT.palmGrove);
add("c-today", "iphone", ["light", "dark"], goto("/c/today", { maps: true }), { as: "karim", geo: inside });
add("c-today", "desktop", ["light"], goto("/c/today", { maps: true }), { as: "karim", geo: inside });
add("c-today-outside", "iphone", ["light", "dark"], async (page) => {
  await goto("/c/today", { maps: true })(page);
  await wait(800);
}, { as: "karim", geo: far(AT.palmGrove) });
add("c-today-denied", "iphone", ["light"], async (page) => {
  await goto("/c/today", { maps: true })(page);
  await wait(500);
}, { as: "karim", geo: "denied" });
const scrollTo = (testid) => async (page) => {
  await page.getByTestId(testid).scrollIntoViewIfNeeded().catch(() => {});
  await page.evaluate((id) => { document.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: "start" }); window.scrollBy(0, -(window.innerWidth < 600 ? 150 : 0)); }, testid);
  await wait(500);
};
// Crew kiosk (fake face engine): the crew list, consent, scan, success, spot check, face lab.
const crewReady = async (page) => {
  await goto("/c/today", { maps: true })(page);
  await page.getByTestId("scan-next").isEnabled().catch(() => {});
  await page.waitForFunction(() => !document.querySelector("[data-testid=scan-next]")?.disabled, undefined, { timeout: 15000 }).catch(() => {});
  await wait(500);
};
const crewScrolled = async (page) => {
  await crewReady(page);
  await scrollTo("scan-next")(page);
};
add("c-today-crew", "iphone", ["light", "dark"], crewScrolled, { as: "karim", geo: inside });
add("c-today-crew", "desktop", ["light"], crewReady, { as: "karim", geo: inside });
const openConsent = async (page) => {
  await goto("/c/team")(page);
  await page.locator("[data-testid^=face-setup-]").first().click();
  await page.getByTestId("face-consent").waitFor();
  await wait(900);
};
add("c-face-consent", "iphone", ["light", "dark"], openConsent, { as: "karim" });
const openScan = async (page) => {
  await openConsent(page);
  await page.getByRole("button", { name: "I agree" }).click();
  await page.getByRole("button", { name: "Simulate face" }).waitFor();
  await wait(900);
};
add("c-face-scan", "iphone", ["light", "dark"], openScan, { as: "karim" });
add("c-face-success", "iphone", ["light", "dark"], async (page) => {
  await openScan(page);
  await page.getByRole("button", { name: "Simulate face" }).click();
  await page.getByTestId("face-success-tick").waitFor();
  await wait(650);
}, { as: "karim" });
add("c-spot-check-banner", "iphone", ["light", "dark"], async (page) => {
  const eng = (await pg.query('SELECT e.id FROM "Engagement" e JOIN "Job" j ON j.id = e."jobId" WHERE j.id = $1', [J.tiling])).rows[0].id;
  const crew = (await pg.query('SELECT "workerId" FROM "PresenceCheck" WHERE "engagementId" = $1 AND kind = \'CHECK_IN\' AND method = \'face\' LIMIT 2', [eng])).rows.map((r) => r.workerId);
  await pg.query('DELETE FROM "SpotCheck" WHERE "engagementId" = $1', [eng]);
  await pg.query(
    `INSERT INTO "SpotCheck" (id, "engagementId", date, slot, "opensAt", "closesAt", status, "workerIds", "createdAt") VALUES ($1,$2,(now() AT TIME ZONE 'Asia/Kolkata')::date,0,now() - interval '3 minutes',now() + interval '12 minutes','OPEN',$3,now())`,
    [randomBytes(12).toString("hex"), eng, crew],
  );
  try {
    await crewReady(page);
    await wait(600);
  } finally {
    // The page has rendered by now; leave no open window behind for the shots that follow.
    await pg.query('DELETE FROM "SpotCheck" WHERE "engagementId" = $1', [eng]);
  }
}, { as: "karim", geo: inside });
add("c-face-lab", "iphone", ["light", "dark"], async (page) => {
  await goto("/c/face-lab")(page);
  await page.getByTestId("lab-enrol").click();
  await page.getByRole("button", { name: "Simulate face" }).click();
  await page.getByTestId("face-capture").waitFor({ state: "detached", timeout: 10000 });
  for (let i = 0; i < 3; i++) {
    await page.getByTestId("lab-match").click();
    await page.getByRole("button", { name: "Simulate face" }).click();
    await page.getByTestId("face-capture").waitFor({ state: "detached", timeout: 10000 });
  }
  await wait(600);
}, { as: "karim" });
// The builder's view of the same morning.
add("b-job-today", "iphone", ["light", "dark"], async (p) => {
  await goto(`/b/jobs/${J.tiling}`)(p);
  await scrollTo("today-card")(p);
}, { as: "builder" });
add("b-job-today", "desktop", ["light"], (p) => goto(`/b/jobs/${J.tiling}`)(p), { as: "builder" });
add("b-noshow-alert", "iphone", ["light", "dark"], async (p) => {
  await goto(`/b/jobs/${J.slab}`)(p);
  await scrollTo("no-show-alert")(p);
}, { as: "builder" });
add("b-noshow-alert", "desktop", ["light"], (p) => goto(`/b/jobs/${J.slab}`)(p), { as: "builder" });
// Job detail with its attendance history.
add("b-job-detail", "iphone", ["light", "dark"], (p) => goto(`/b/jobs/${J.tiling}`)(p), { as: "builder" });
add("b-job-detail", "desktop", ["light"], (p) => goto(`/b/jobs/${J.tiling}`)(p), { as: "builder" });
add("b-job-detail-bids", "iphone", ["light"], (p) => goto(`/b/jobs/${J.masonry}`)(p), { as: "builder" });

// --- run ---
await ensureServer();
const executablePath =
  process.env.CHROMIUM_PATH ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
// Software WebGL so MapLibre renders in headless Chromium.
const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
const browser = await chromium.launch({
  executablePath,
  // Chromium ignores HTTPS_PROXY by itself; the tile and geocoding hosts may need it.
  proxy: proxy ? { server: proxy, bypass: "localhost,127.0.0.1" } : undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const tokens = {};
let n = 0;
for (const s of shots) {
  // The contractor notifications shot reuses the "notifications" name with a "c-" prefix.
  const base = s.name === "notifications" && s.opts.as === "rafiq" ? "c-notifications" : s.name;
  const file = `${base}-${s.device}-${s.scheme}`;
  if (ONLY && !file.includes(ONLY)) continue;
  const geo = s.opts.geo ?? (s.opts.as === "karim" ? near(AT.palmGrove) : near(AT.skyline));
  const ctx = await browser.newContext({
    ...(s.device === "iphone" ? IPHONE : DESKTOP),
    colorScheme: s.scheme,
    locale: "en-IN",
    permissions: geo === "denied" ? [] : ["geolocation"],
    geolocation: geo === "denied" ? undefined : geo,
  });
  if (s.opts.as) {
    tokens[s.opts.as] ??= await sessionFor(PHONE[s.opts.as]);
    await ctx.addCookies([{ name: "ln_session", value: tokens[s.opts.as], url: BASE, httpOnly: true, sameSite: "Lax" }]);
  }
  await ctx.route("https://photon.komoot.io/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: photon(route.request().url()),
    }),
  );
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await s.run(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) console.warn(`  ! ${file}: horizontal overflow ${overflow}px`);
    const full = s.name === "design";
    // Desktop shots are JPEG (q80); phone shots are palette PNGs. Keeps docs/screenshots small.
    const jpeg = s.device === "desktop";
    const raw = await page.screenshot({
      type: jpeg ? "jpeg" : "png",
      ...(jpeg ? { quality: 80 } : {}),
      fullPage: full && s.device === "iphone" ? true : false,
    });
    const out = jpeg ? raw : await sharp(raw).png({ palette: true, quality: 90, compressionLevel: 9, effort: 8 }).toBuffer();
    writeFileSync(`${OUT}${file}.${jpeg ? "jpg" : "png"}`, out);
    n++;
    console.log("ok", file);
  } catch (e) {
    console.error("FAIL", file, e.message.split("\n")[0]);
    process.exitCode = 1;
  }
  if (errors.length) console.warn("  page errors:", errors.join(" | "));
  await ctx.close();
}
await browser.close();
await pg.end();
if (server) process.kill(-server.pid);
console.log(`${n} screenshots in docs/screenshots/`);
