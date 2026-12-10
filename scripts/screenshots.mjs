// Captures every screen at iPhone 15 (light + dark) and desktop 1440x900 (light).
//
//   npm run build
//   node scripts/screenshots.mjs            # starts `next start` on :3100 if nothing is listening
//   BASE_URL=http://localhost:3000 node scripts/screenshots.mjs
//   ONLY=c-feed node scripts/screenshots.mjs   # substring filter on output names
//
// Output: docs/screenshots/<screen>-<device>-<scheme>.png
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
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
const add = (name, device, schemes, run) =>
  schemes.forEach((scheme) => shots.push({ name, device, scheme, run }));

const goto = (path) => async (page) => {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await wait(1000);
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
for (const [name, path] of Object.entries(hero)) {
  add(name, "iphone", ["light", "dark"], goto(path));
  add(name, "desktop", ["light"], goto(path));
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
add("b-post-site", "iphone", ["light"], async (page) => {
  await goto("/b/post?trade=mason")(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await wait(900);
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
});
add("c-job-sheet", "desktop", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).click();
  await wait(900);
});
add("c-offer-sheet", "iphone", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("button", { name: /Compound wall/ }).click();
  await wait(900);
  await page.getByRole("button", { name: "Make an offer" }).click();
  await wait(700);
});
add("c-map", "iphone", ["light", "dark"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("radio", { name: "Map" }).click();
  await wait(1200);
});
add("c-map", "desktop", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("radio", { name: "Map" }).click();
  await wait(1200);
});
add("c-map-half", "iphone", ["light"], async (page) => {
  await goto("/c")(page);
  await page.getByRole("radio", { name: "Map" }).click();
  await wait(1000);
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
add("c-today-outside", "iphone", ["light"], async (page) => {
  await goto("/c/today")(page);
  await page.getByRole("switch", { name: /outside/ }).click();
  await wait(500);
});
const checkIn = async (page, finish) => {
  await goto("/c/today")(page);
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
const browser = await chromium.launch({ executablePath });
let n = 0;
for (const s of shots) {
  const file = `${s.name}-${s.device}-${s.scheme}`;
  if (ONLY && !file.includes(ONLY)) continue;
  const ctx = await browser.newContext({
    ...(s.device === "iphone" ? IPHONE : DESKTOP),
    colorScheme: s.scheme,
    locale: "en-IN",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await s.run(page);
    // guard: no horizontal overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) console.warn(`  ! ${file}: horizontal overflow ${overflow}px`);
    const full = s.name === "design";
    await page.screenshot({ path: `${OUT}${file}.png`, fullPage: full && s.device === "iphone" ? true : false });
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
