// Colours of your own run into each other, as a small soft picture behind the room (Settings → Colours → a theme of your own →
// Background → My colours). It's the album's blurred cover's stand-in: laid, veiled and moved as that is (room.svelte.ts).
import { composite } from './ground';
import { lightness } from './palette';

const W = 64;
const H = 36;
/** where each of the colours lies, across and down */
export const SPOTS = [
  [0.1, 0.1],
  [0.92, 0.15],
  [0.85, 0.95],
  [0.15, 0.9],
] as const;
/** The same as a CSS background: for a small picture of it, and until the canvas's is there. */
export const blendCss = (colours: readonly string[]): string => [...SPOTS.map(([x, y], i) => `radial-gradient(90% 110% at ${x * 100}% ${y * 100}%, ${colours[i]}, transparent 70%)`), `linear-gradient(${composite(colours[0]!, 0.5, colours[2]!)}, ${composite(colours[1]!, 0.5, colours[3]!)})`].join(', ');

const made = new Map<string, { blur: string | null; shows: [string, string] | null }>();
export function blendOf(colours: readonly string[]): { blur: string | null; shows: [string, string] | null } {
  const key = colours.join();
  const known = made.get(key);
  if (known) return known;
  const byLight = [...colours].sort((a, b) => lightness(b) - lightness(a));
  const now = { blur: draw(colours), shows: [byLight[0]!, byLight.at(-1)!] as [string, string] };
  if (made.size > 60) made.clear();
  made.set(key, now);
  return now;
}
function draw(colours: readonly string[]): string | null {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  const rgb = colours.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const img = g.createImageData(W, H);
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i += 4) {
      // (each as much as it's near: no edges anywhere, and nothing brighter or darker than the four)
      const near = SPOTS.map(([sx, sy]) => 1 / (0.04 + (x / W - sx) ** 2 + (y / H - sy) ** 2) ** 1.6);
      const all = near.reduce((a, b) => a + b);
      for (let k = 0; k < 3; k++) img.data[i + k] = near.reduce((sum, n, j) => sum + n * rgb[j]![k]!, 0) / all;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
