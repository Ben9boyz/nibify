// A theme goes by no album, but the playing one's colours are in its light (lib/scenes.ts): the northern lights, the sun
// through the pines, the paper sun. Only the hue: each light stays as bright as it was painted, so the room's text reads on
// it whatever is playing, and a black-and-white cover leaves the theme its own.
import type { Palette } from './palette';

type RGB = [number, number, number];
export interface Aura {
  /** its two colours, each as bright as 1 */
  one: RGB;
  two: RGB;
  /** how much there is of them: 0 for a grey cover, 1 for a colourful one */
  much: number;
}
const WEIGHT: RGB = [0.299, 0.587, 0.114];
/** the strongest a channel may be of it: a pure blue would have to be 9 times as strong to be as bright, and would be cut off */
const MOST = 2.4;
const bright = (c: RGB) => c.reduce((s, v, i) => s + v * WEIGHT[i]!, 0);
const hex = (c: RGB) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
const chroma = (c: RGB) => Math.max(...c) - Math.min(...c);
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;

function even(c: RGB): RGB {
  const b = Math.max(0.02, bright(c));
  const of = c.map((v) => v / b) as RGB;
  const top = Math.max(...of);
  const k = top > MOST ? (MOST - 1) / (top - 1) : 1;
  return of.map((v) => +(1 + (v - 1) * k).toFixed(3)) as RGB;
}

export function auraOf(palette: Palette | null): Aura | null {
  if (!palette) return null;
  const [one, two] = palette.map(rgb).sort((a, b) => chroma(b) - chroma(a)) as [RGB, RGB, RGB];
  const much = +Math.min(1, Math.max(0, (chroma(one) - 0.08) / 0.22)).toFixed(2);
  // (one colour and a grey: that one twice)
  return much ? { one: even(one), two: even(chroma(two) > 0.12 ? two : one), much } : null;
}

/** The same light on nibify's own parts (skins.css --nib-aura): its first colour, clear in a dark room, pale in a light one. */
export function auraColour(aura: Aura | null, scheme: 'dark' | 'light'): string | null {
  if (!aura) return null;
  const { one, much } = aura;
  const at = scheme === 'dark' ? 0.44 : 0.74;
  return hex(one.map((v) => (1 + (v - 1) * (0.4 + 0.6 * much)) * at) as RGB);
}
