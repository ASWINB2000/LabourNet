// Copies only the Human (@vladmandic/human) models that face check-in uses into public/models/human/
// (gitignored), so the browser loads them from our own origin and the service worker can cache them.
// Runs before `dev` and `build`.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// face detector, 468-point mesh (blink + head turn), identity descriptor, passive anti-spoof and liveness
export const MODELS = ["blazeface", "facemesh", "faceres", "antispoof", "liveness"];

const src = fileURLToPath(new URL("../node_modules/@vladmandic/human/models/", import.meta.url));
const out = fileURLToPath(new URL("../public/models/human/", import.meta.url));
mkdirSync(out, { recursive: true });
let bytes = 0;
for (const name of MODELS) {
  for (const ext of ["json", "bin"]) {
    const from = join(src, `${name}.${ext}`);
    if (!existsSync(from)) throw new Error(`Missing Human model file: ${from}`);
    copyFileSync(from, join(out, `${name}.${ext}`));
    bytes += statSync(from).size;
  }
}
console.log(`copied ${MODELS.length} Human models (${(bytes / 1048576).toFixed(1)} MB) to public/models/human/`);
