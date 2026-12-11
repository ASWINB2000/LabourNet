// Renders PWA PNG icons from SVG using sharp. Run: node scripts/generate-icons.mjs
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";

const out = new URL("../public/icons/", import.meta.url);
mkdirSync(out, { recursive: true });

const icon = readFileSync(new URL("../app/icon.svg", import.meta.url));

// Maskable: full-bleed laterite square, mark scaled into the 80% safe zone.
const maskable = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="t" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#D9500F"/><stop offset="1" stop-color="#B33A08"/>
    </linearGradient>
    <clipPath id="d"><path d="M136 322a120 120 0 0 1 240 0z"/></clipPath>
  </defs>
  <rect width="512" height="512" fill="url(#t)"/>
  <g transform="translate(256 262) scale(0.78) translate(-256 -262)">
    <path d="M136 322a120 120 0 0 1 240 0z" fill="#fff"/>
    <g clip-path="url(#d)" stroke="#C2410C" stroke-width="12">
      <path d="M120 272h272M120 220h272"/><path d="M196 272v50M316 272v50"/>
      <path d="M256 220v52"/><path d="M196 168v52M316 168v52"/>
    </g>
    <rect x="100" y="322" width="312" height="48" rx="24" fill="#fff"/>
  </g>
</svg>`;

const jobs = [
  [icon, 192, "icon-192.png"],
  [icon, 512, "icon-512.png"],
  [Buffer.from(maskable), 180, "apple-touch-icon.png"],
  [Buffer.from(maskable), 512, "maskable-512.png"],
];
for (const [svg, size, name] of jobs) {
  await sharp(svg, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(new URL(name, out).pathname);
  console.log("wrote", name);
}
