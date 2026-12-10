// Captures every screen at iPhone 15 (light + dark) and desktop 1440x900 (light).
//
//   npm run build
//   node scripts/screenshots.mjs            # starts `next start` on :3100 if nothing is listening
//   BASE_URL=http://localhost:3000 node scripts/screenshots.mjs
//   ONLY=c-feed node scripts/screenshots.mjs   # substring filter on output names
//
// Output: docs/screenshots/<screen>-<device>-<scheme>.png (desktop: .jpg)
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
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

// Skyline Towers, Block B (lib/mock.ts) has a 200 m geofence.
const SITE = { latitude: 10.0089, longitude: 76.3487 };
const GEO = {
  inside: { ...SITE, latitude: SITE.latitude + 0.00034, accuracy: 18 }, // about 38 m from the site
  outside: { ...SITE, latitude: SITE.latitude - 0.0108, accuracy: 20 }, // about 1.2 km away
};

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

async function isUp() {
  try {
    const r = await fetch(BASE + "/offline");
    return r.ok;
  } catch {
    return false;
  }
}

let server;
async function ensureServer() {
  if (await isUp()) return;
  console.log("starting next start on", PORT);
  server = spawn("npx", ["next", "start", "-p", PORT], { stdio: "ignore", detached: true });
  for (let i = 0; i < 60; i++) {
    if (await isUp()) return;
    await wait(500);
  }
  throw new Error("server did not start (run `npm run build` first)");
}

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

const shots = []; // { name, device, scheme, run(page) }
// opts.geo: "inside" | "outside" | "denied" (default inside)
const add = (name, device, schemes, run, opts = {}) =>
  schemes.forEach((scheme) => shots.push({ name, device, scheme, run, opts }));

const goto = (path, { maps = false } = {}) => async (page) => {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await wait(1000);
  if (maps) await mapsIdle(page);
};

// --- screens, three renderings each ---
const hero = {
  welcome: "/",
  "b-home": "/b",
  "b-post": "/b/post?trade=mason",
  "b-bids": "/b/jobs/j1/bids",
  "c-feed": "/c",
  "c-today": "/c/today",
};
const withMap = new Set(["b-bids", "c-today"]);
for (const [name, path] of Object.entries(hero)) {
  add(name, "iphone", ["light", "dark"], goto(path, { maps: withMap.has(name) }));
  add(name, "desktop", ["light"], goto(path, { maps: withMap.has(name) }));
}
add("design", "iphone", ["light", "dark"], goto("/design"));
add("design", "desktop", ["light"], goto("/design"));
add("offline", "iphone", ["light"], goto("/offline"));
for (const [name, path] of Object.entries({
  "b-jobs": "/b/jobs",
  "b-account": "/b/account",
  "c-team": "/c/team",
})) {
  add(name, "iphone", ["light"], goto(path));
}

// --- interactive states ---
add("b-post-review", "iphone", ["light"], async (page) => {
  await goto("/b/post?trade=mason")(page);
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Continue" }).click();
    await wait(500);
  }
  await wait(500);
});
const toSiteStep = async (page) => {
  await goto("/b/post?trade=mason")(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await wait(700);
  await mapsIdle(page);
};
add("b-post-site", "iphone", ["light", "dark"], toSiteStep);
add("b-post-site", "desktop", ["light"], toSiteStep);
const openPicker = async (page) => {
  await toSiteStep(page);
  await page.getByRole("button", { name: /Add new site/ }).click();
  await wait(900);
  await mapsIdle(page);
  // wait for the reverse-geocoded address to replace the skeleton
  await page.waitForFunction(() => document.querySelector("[aria-live=polite] .text-headline"), undefined, { timeout: 12000 }).catch(() => {});
  await wait(500);
};
add("b-site-picker", "iphone", ["light", "dark"], openPicker);
add("b-site-picker", "desktop", ["light"], openPicker);
add("b-site-picker-search", "iphone", ["light"], async (page) => {
  await openPicker(page);
  await page.getByRole("searchbox", { name: /Search for a site/ }).fill("Infopark");
  await page.waitForSelector("[role=option]", { timeout: 12000 }).catch(() => {});
  await wait(600);
});
add("b-site-picker-search", "iphone", ["dark"], async (page) => {
  await openPicker(page);
  await page.getByRole("searchbox", { name: /Search for a site/ }).fill("Lulu mall");
  await page.waitForSelector("[role=option]", { timeout: 12000 }).catch(() => {});
  await wait(600);
});
add("b-post-pay", "iphone", ["dark"], async (page) => {
  await goto("/b/post?trade=mason")(page);
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Continue" }).click();
    await wait(500);
  }
  await wait(400);
});
add("b-bids-sheet", "iphone", ["light", "dark"], async (page) => {
  await goto("/b/jobs/j1/bids")(page);
  await page.getByRole("button", { name: /View profile of Rafiq/ }).click();
  await wait(1100);
});
add("b-bids-price", "desktop", ["light"], async (page) => {
  await goto("/b/jobs/j1/bids")(page);
  await page.getByRole("radio", { name: "Price" }).click();
  await wait(600);
});
add("c-job-sheet", "iphone", ["light", "dark"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).click();
  await wait(1100);
  await mapsIdle(page);
});
add("c-job-sheet", "desktop", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).click();
  await wait(900);
  await mapsIdle(page);
});
add("c-offer-sheet", "iphone", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).click();
  await wait(900);
  await page.getByRole("button", { name: "Make an offer" }).click();
  await wait(700);
});
const openMap = async (page) => {
  await goto("/c")(page);
  await page.getByRole("radio", { name: "Map" }).click();
  await wait(600);
  await mapsIdle(page);
};
add("c-map", "iphone", ["light", "dark"], openMap);
add("c-map", "desktop", ["light"], openMap);
const selectMarker = async (page) => {
  await openMap(page);
  await page.getByRole("button", { name: /Compound wall.*per day/ }).click();
  await wait(900);
  await mapsIdle(page);
};
add("c-map-selected", "iphone", ["light", "dark"], selectMarker);
add("c-map-selected", "desktop", ["light"], selectMarker);
add("c-map-half", "iphone", ["light"], async (page) => {
  await openMap(page);
  // drag the sheet handle up to the half snap
  const box = await page.locator("section[aria-label$='near you'] .cursor-grab").boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + 12;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(x, y - i * 22);
  await page.mouse.up();
  await wait(900);
});
// Real geolocation 1.2 km away (no dev toggle).
add("c-today-outside", "iphone", ["light", "dark"], async (page) => {
  await goto("/c/today", { maps: true })(page);
  await wait(800);
}, { geo: "outside" });
add("c-today-denied", "iphone", ["light"], async (page) => {
  await goto("/c/today", { maps: true })(page);
  await wait(500);
}, { geo: "denied" });
const checkIn = async (page, finish) => {
  await goto("/c/today", { maps: true })(page);
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await wait(2000);
  await page.setInputFiles("input[type=file]", { name: "site.png", mimeType: "image/png", buffer: photo });
  await wait(600);
  if (finish) {
    await page.getByRole("button", { name: /Confirm check-in/ }).click();
    await wait(1200);
    await page.evaluate(() => window.scrollTo(0, 0));
    await wait(400);
  }
};
add("c-today-photo", "iphone", ["light"], (p) => checkIn(p, false));
add("c-today-done", "iphone", ["light", "dark"], (p) => checkIn(p, true));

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
let n = 0;
for (const s of shots) {
  const file = `${s.name}-${s.device}-${s.scheme}`;
  if (ONLY && !file.includes(ONLY)) continue;
  const ctx = await browser.newContext({
    ...(s.device === "iphone" ? IPHONE : DESKTOP),
    colorScheme: s.scheme,
    locale: "en-IN",
    permissions: s.opts.geo === "denied" ? [] : ["geolocation"],
    geolocation: s.opts.geo === "denied" ? undefined : GEO[s.opts.geo ?? "inside"],
  });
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
    // guard: no horizontal overflow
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
if (server) process.kill(-server.pid);
console.log(`${n} screenshots in docs/screenshots/`);
