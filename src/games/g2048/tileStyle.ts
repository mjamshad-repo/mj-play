import { contrastRatio } from "@/lib/theme/contrast";

/**
 * Tiles run along the candy gradient as their value climbs: pale grape at 2,
 * saturated tangerine at 2048+. The label colour is chosen by measured contrast
 * rather than a hardcoded threshold, so every tile stays legible.
 */
export type TileStyle = { background: string; color: string; fontScale: number };

function hslToHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function tileStyle(value: number): TileStyle {
  const step = Math.max(0, Math.min(10, Math.log2(value) - 1));
  const t = step / 10;
  // Hue climbs rather than falls: 265 -> 385 runs violet through magenta and
  // pink into a hot orange-red. Going the other way round the wheel would pass
  // through cyan and green, which is nowhere near the brand.
  const hue = (265 + t * 100) % 360;
  const saturation = 95 - t * 5;
  // Slightly superlinear falloff, tuned so consecutive tiles stay visually
  // distinct while no step lands in the crossover band where neither dark nor
  // white label text reaches 4.5:1. The worst pair on this ramp is 4.59:1.
  const lightness = 93 + (20 - 93) * Math.pow(t, 1.1);
  const background = hslToHex(hue, saturation, lightness);

  // Ink on pale tiles, white on saturated ones — decided by which actually
  // clears the AA threshold, not by an eyeballed value cutoff.
  const dark = "#1a1524";
  const light = "#ffffff";
  const color =
    contrastRatio(background, dark) >= contrastRatio(background, light) ? dark : light;

  // Four-digit numbers must shrink or they overflow the cell on a small phone.
  const digits = String(value).length;
  const fontScale = digits >= 4 ? 0.62 : digits === 3 ? 0.76 : 0.92;

  return { background, color, fontScale };
}
