/**
 * Renders static Open Graph images for the site and each game.
 *
 * Deliberately generated at build time rather than by a runtime ImageResponse:
 * the static export that ships inside the Android app has no server to render
 * one, and a shared link must show the same card whichever target produced it.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const OUT = "public/og";
const W = 1200;
const H = 630;

const GAMES = [
  { id: "home", title: "MJPlayNow", tagline: "Tap. Play. Done." },
  { id: "2048", title: "2048", tagline: "Slide tiles, merge numbers, reach 2048." },
  { id: "snake", title: "Snake", tagline: "Eat, grow, and don't run into yourself." },
  { id: "flappy", title: "Flappy", tagline: "Tap to fly. Mind the gaps." },
  { id: "ludo", title: "Ludo", tagline: "Roll, race, and knock your rivals home." },
  {
    id: "daily",
    title: "Daily word",
    tagline: "One word. Six tries. Same for everyone.",
  },
];

/** Escapes text for inclusion in SVG markup. */
function esc(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function card({ title, tagline }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7c3aed"/>
      <stop offset="100%" stop-color="#be1f7a"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#120e1e"/>
  <rect x="0" y="0" width="${W}" height="14" fill="url(#g)"/>
  <circle cx="1080" cy="120" r="180" fill="url(#g)" opacity="0.18"/>
  <text x="80" y="250" font-family="Helvetica,Arial,sans-serif" font-size="96" font-weight="bold" fill="#ffffff">${esc(title)}</text>
  <text x="80" y="330" font-family="Helvetica,Arial,sans-serif" font-size="40" fill="#b7aecd">${esc(tagline)}</text>
  <text x="80" y="560" font-family="Helvetica,Arial,sans-serif" font-size="30" font-weight="bold" fill="#b892ff">mjplaynow</text>
</svg>`;
}

await mkdir(OUT, { recursive: true });
for (const game of GAMES) {
  await sharp(Buffer.from(card(game)))
    .png()
    .toFile(`${OUT}/${game.id}.png`);
  console.log(`wrote ${OUT}/${game.id}.png`);
}
