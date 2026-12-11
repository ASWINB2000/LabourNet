// maplibre-gl v6 loads its web worker from a URL next to the library file, which bundlers do not copy.
// Serve it from /public instead (MapViewImpl calls setWorkerUrl). Runs before `dev` and `build`.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json")) + "/dist";
const out = fileURLToPath(new URL("../public/vendor/maplibre/", import.meta.url));
mkdirSync(out, { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), join(out, "maplibre-gl-worker.mjs"));
console.log("copied maplibre worker to public/vendor/maplibre/");
