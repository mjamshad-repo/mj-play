/**
 * Renders the app icons from one SVG source so the whole set stays in sync.
 * Run with `npm run icons` after changing the mark.
 *
 * Maskable icons are cropped to a circle by Android launchers, so the mark is
 * drawn inside the inner 80% safe zone with the gradient bleeding to the edge.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const OUT = "public/icons";

/** @param {number} size @param {boolean} maskable */
function svg(size, maskable) {
  const inset = maskable ? size * 0.22 : size * 0.24;
  const radius = maskable ? 0 : size * 0.22;
  const w = size - inset * 2;
  // A rounded play triangle: the app's whole promise is "tap and it starts".
  const p = (x, y) => `${inset + x * w},${inset + y * w}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7c3aed"/>
      <stop offset="55%" stop-color="#d9268c"/>
      <stop offset="100%" stop-color="#fb7a28"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${radius}" fill="url(#g)"/>
  <path d="M ${p(0.28, 0.16)} L ${p(0.82, 0.5)} L ${p(0.28, 0.84)} Z"
        fill="#ffffff" stroke="#ffffff" stroke-width="${size * 0.07}" stroke-linejoin="round"/>
</svg>`;
}

const TARGETS = [
  { file: "icon-192.png", size: 192, maskable: false },
  { file: "icon-512.png", size: 512, maskable: false },
  { file: "icon-maskable-192.png", size: 192, maskable: true },
  { file: "icon-maskable-512.png", size: 512, maskable: true },
  { file: "apple-touch-icon.png", size: 180, maskable: true },
];

await mkdir(OUT, { recursive: true });
for (const { file, size, maskable } of TARGETS) {
  await sharp(Buffer.from(svg(size, maskable)))
    .png()
    .toFile(`${OUT}/${file}`);
  console.log(`wrote ${OUT}/${file}`);
}
await writeFile("public/icon.svg", svg(512, false));
console.log("wrote public/icon.svg");

// Favicon: 32px is what browsers actually render in a tab.
await sharp(Buffer.from(svg(64, false)))
  .resize(32, 32)
  .png()
  .toFile("public/favicon.png");
console.log("wrote public/favicon.png");
