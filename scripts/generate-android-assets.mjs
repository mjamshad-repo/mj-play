/**
 * Generates the Android launcher icons and splash from the same SVG mark as the
 * web icons, so the two can never drift.
 *
 * Adaptive icons are cropped to a circle (and animated) by launchers, so the
 * foreground layer keeps the mark inside the inner 66% safe zone and the
 * background is a flat brand colour.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const RES = "android/app/src/main/res";
const BRAND = "#7c3aed";

const DENSITIES = {
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
};

/** The play mark, drawn inside a safe zone fraction of the canvas. */
function mark(size, safe) {
  const inset = (size * (1 - safe)) / 2;
  const w = size - inset * 2;
  const p = (x, y) => `${inset + x * w},${inset + y * w}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <path d="M ${p(0.3, 0.16)} L ${p(0.8, 0.5)} L ${p(0.3, 0.84)} Z"
        fill="#ffffff" stroke="#ffffff" stroke-width="${size * 0.06}" stroke-linejoin="round"/>
</svg>`;
}

function gradientSquare(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#7c3aed"/><stop offset="55%" stop-color="#d9268c"/><stop offset="100%" stop-color="#fb7a28"/>
  </linearGradient></defs>
  <rect width="${size}" height="${size}" fill="url(#g)"/>
</svg>`;
}

for (const [density, scale] of Object.entries(DENSITIES)) {
  const dir = `${RES}/mipmap-${density}`;
  await mkdir(dir, { recursive: true });

  const legacy = Math.round(48 * scale);
  await sharp(Buffer.from(gradientSquare(legacy)))
    .composite([{ input: Buffer.from(mark(legacy, 0.62)) }])
    .png()
    .toFile(`${dir}/ic_launcher.png`);
  await sharp(Buffer.from(gradientSquare(legacy)))
    .composite([{ input: Buffer.from(mark(legacy, 0.62)) }])
    .png()
    .toFile(`${dir}/ic_launcher_round.png`);

  // Adaptive foreground is 108dp with only the inner 72dp guaranteed visible.
  const adaptive = Math.round(108 * scale);
  await sharp(Buffer.from(mark(adaptive, 0.42)))
    .png()
    .toFile(`${dir}/ic_launcher_foreground.png`);

  // Named splash_logo, not splash: drawable/splash.xml below is the resource
  // called "splash", and a bitmap of the same name in a density folder would be
  // a competing configuration of it rather than a layer inside it.
  const splashDir = `${RES}/drawable-${density}`;
  await mkdir(splashDir, { recursive: true });
  const splash = Math.round(160 * scale);
  await sharp(Buffer.from(gradientSquare(splash)))
    .composite([{ input: Buffer.from(mark(splash, 0.5)) }])
    .png()
    .toFile(`${splashDir}/splash_logo.png`);

  console.log(`wrote ${density}`);
}

await mkdir(`${RES}/values`, { recursive: true });
await writeFile(
  `${RES}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${BRAND}</color>
</resources>
`,
);

await mkdir(`${RES}/mipmap-anydpi-v26`, { recursive: true });
for (const name of ["ic_launcher", "ic_launcher_round"]) {
  await writeFile(
    `${RES}/mipmap-anydpi-v26/${name}.xml`,
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`,
  );
}

await mkdir(`${RES}/drawable`, { recursive: true });
await writeFile(
  `${RES}/drawable/splash.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/splash_background"/>
    <item>
        <bitmap android:gravity="center" android:src="@drawable/splash_logo"/>
    </item>
</layer-list>
`,
);

await writeFile(
  `${RES}/values/splash_colors.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="splash_background">#120e1e</color>
</resources>
`,
);

console.log("android assets written");
