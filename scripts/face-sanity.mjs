// Sanity check for HumanFaceEngine in a real Chromium (software WebGL, so slow but representative of the maths):
//
//   node scripts/copy-human-models.mjs && node scripts/face-sanity.mjs
//
// Human ships no portrait photos, only assets/samples.jpg (a strip of 8 stock photos above an annotated group
// shot). The strip is cropped into: A = a woman, B = a man (two different people), plus A2 = A mirrored and
// re-lit (stands in for "the same person, second capture"). The script prints detection, embedding length,
// anti-spoof/liveness scores, eye aspect ratio, head turn, and the similarity for genuine and impostor pairs.
// If the sample file is missing it says so and exits 0.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../", import.meta.url));
const samples = join(root, "node_modules/@vladmandic/human/assets/samples.jpg");
if (!existsSync(samples)) {
  console.log("SKIP: node_modules/@vladmandic/human/assets/samples.jpg not found, no sample faces to test with.");
  process.exit(0);
}
if (!existsSync(join(root, "public/models/human/faceres.bin"))) {
  console.log("Models missing: run `node scripts/copy-human-models.mjs` first.");
  process.exit(1);
}

const work = join(tmpdir(), "labournet-face-sanity");
mkdirSync(work, { recursive: true });
const crop = (name, left, top, width, height, scale = 3) =>
  sharp(samples).extract({ left, top, width, height }).resize({ width: width * scale }).jpeg({ quality: 92 }).toFile(join(work, name));
await crop("a.jpg", 168, 0, 150, 158); // woman, blue top
await crop("b.jpg", 330, 0, 205, 158); // man in a dark suit
await sharp(join(work, "a.jpg")).flop().modulate({ brightness: 0.9, saturation: 1.1 }).jpeg({ quality: 85 }).toFile(join(work, "a2.jpg"));
await sharp(join(work, "a.jpg")).resize({ width: 300 }).jpeg({ quality: 60 }).toFile(join(work, "a3.jpg")); // low-res, compressed

const bundle = await build({
  stdin: {
    contents: `import { HumanFaceEngine } from "./lib/face/human-engine.ts"; import { similarity } from "./lib/face/match.ts"; window.__t = { HumanFaceEngine, similarity };`,
    resolveDir: root,
    sourcefile: "entry.ts",
  },
  bundle: true,
  format: "esm",
  platform: "browser",
  write: false,
  logLevel: "error",
  define: { "process.env.NEXT_PUBLIC_FACE_ENGINE": '"human"' },
});
const js = bundle.outputFiles[0].text;
const mime = { ".json": "application/json", ".bin": "application/octet-stream", ".jpg": "image/jpeg", ".js": "text/javascript" };
const server = createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? "/").split("?")[0]);
  const send = (body, type) => (res.writeHead(200, { "Content-Type": type }), res.end(body));
  if (url === "/") return send(`<!doctype html><meta charset=utf-8><script type=module src=/bundle.js></script><body>sanity`, "text/html");
  if (url === "/bundle.js") return send(js, "text/javascript");
  const file = url.startsWith("/models/human/") ? join(root, "public", url) : url.startsWith("/img/") ? join(work, url.slice(5)) : null;
  if (file && existsSync(file)) return send(readFileSync(file), mime[extname(file)] ?? "application/octet-stream");
  res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const exe = process.env.PW_CHROMIUM ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const browser = await chromium.launch({
  executablePath: exe,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("page error:", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("console error:", m.text().slice(0, 400)));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.__t, undefined, { timeout: 30000 });
  const out = await page.evaluate(async () => {
    const { HumanFaceEngine, similarity } = window.__t;
    const engine = new HumanFaceEngine();
    const info = await engine.load();
    const load = async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    };
    const names = ["a", "a2", "a3", "b"];
    const res = {};
    for (const n of names) {
      const img = await load(`/img/${n}.jpg`);
      const a = await engine.analyze(img, true);
      res[n] = { faces: a.faces, boxScore: a.boxScore, ear: a.ear, turn: a.turn, antispoof: a.antispoof, live: a.live, embeddingLength: a.embedding?.length ?? 0, ms: Math.round(a.ms), embedding: a.embedding };
    }
    const sim = (x, y) => (res[x].embedding && res[y].embedding ? similarity(res[x].embedding, res[y].embedding) : null);
    const genuine = { "A vs A mirrored/re-lit": sim("a", "a2"), "A vs A low-res": sim("a", "a3") };
    const impostor = { "A vs B": sim("a", "b"), "A2 vs B": sim("a2", "b"), "A3 vs B": sim("a3", "b") };
    for (const n of names) delete res[n].embedding;
    return { info, res, genuine, impostor };
  });
  console.log("engine:", JSON.stringify(out.info));
  for (const [n, r] of Object.entries(out.res)) console.log(`image ${n}:`, JSON.stringify(r));
  console.log("genuine similarity:", JSON.stringify(out.genuine));
  console.log("impostor similarity:", JSON.stringify(out.impostor));
  const g = Object.values(out.genuine).filter((v) => v !== null);
  const i = Object.values(out.impostor).filter((v) => v !== null);
  const ok = out.res.a.faces === 1 && out.res.b.faces === 1 && out.res.a.embeddingLength === 1024 && g.length && i.length && Math.min(...g) > Math.max(...i);
  console.log(ok ? "PASS: faces detected, 1024-d embeddings, genuine pairs score above impostor pairs." : "FAIL: see numbers above.");
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
  server.close();
}
