// A theme goes by no album, but the playing one's colours are its light (lib/scenes.ts): the northern lights, the sun
// through the pines, the paper sun. Only the hue: each light stays as bright as it was painted, so the room's text reads on
// it whatever is playing. A black-and-white cover's light is silver.
type RGB = [number, number, number];
export interface Aura {
  /** its two colours, each as bright as 1 */
  one: RGB;
  two: RGB;
  /** how much there is of them, 0–1 */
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

/** a cover's two lights, #rrggbb, the one there's most of first; the same twice for a cover of one colour */
export type Lights = [string, string];

/** hues this near (degrees) are one colour */
const NEAR = 28;
/** …and this far apart, two */
const APART = 48;
/** the second counts when there's this much of it beside the first: half the light is its (less, and a few yellow letters
 *  had a blue cover's room olive) */
const SECOND = 0.16;
/** a cover this grey (0–1, how coloured it is on the whole) has no colour of its own */
const GREY = 0.014;
const hueOf = ([r, g, b]: RGB): number => {
  const top = Math.max(r, g, b);
  const c = top - Math.min(r, g, b);
  if (!c) return 0;
  return 60 * (top === r ? ((g - b) / c + 6) % 6 : top === g ? (b - r) / c + 2 : (r - g) / c + 4);
};
const between = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
/** as strong as light of that hue looks: a cover's shades mixed come out muddy */
function clear(c: RGB): RGB {
  const top = Math.max(...c);
  const low = Math.min(...c);
  const was = (top - low) / top;
  const want = Math.max(was, Math.min(0.78, was * 1.7));
  return c.map((v) => 1 - ((top - v) / (top - low)) * want) as RGB;
}

/** The colours seen on a cover, from its pixels (RGBA bytes): what's strongly coloured counts, however thin its strokes or
 *  dark the rest of it. (Not the record's three, lib/palette.ts: those are the commonest shades, black and mud too.) */
export function lightsFromPixels(px: Uint8ClampedArray): Lights | null {
  const dots: { c: RGB; hue: number; much: number }[] = [];
  let n = 0;
  let all = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    if (px[i + 3]! < 128) continue;
    n++;
    const c = [px[i]! / 255, px[i + 1]! / 255, px[i + 2]! / 255] as RGB;
    const much = chroma(c) ** 1.6;
    if (chroma(c) < 0.03) continue;
    all += much;
    dots.push({ c, hue: hueOf(c), much });
  }
  if (!n) return null;
  if (all / n < GREY) return ['#f2f4f8', '#f2f4f8'];
  // round the wheel: how much there is within NEAR of each hue, the nearest counting most
  const wheel = Array.from({ length: 72 }, (_, k) => dots.reduce((s, d) => s + d.much * Math.max(0, 1 - between(d.hue, k * 5) / NEAR), 0));
  const most = (from: number[]) => from.reduce((best, v, k) => (v > from[best]! ? k : best), 0);
  const at = (hue: number) => {
    const near = dots.filter((d) => between(d.hue, hue) <= NEAR);
    const sum = near.reduce((s, d) => s + d.much, 0);
    return hex(clear([0, 1, 2].map((i) => near.reduce((s, d) => s + d.c[i]! * d.much, 0) / sum) as RGB));
  };
  const first = most(wheel);
  const others = wheel.map((v, k) => (between(k * 5, first * 5) >= APART ? v : 0));
  const second = most(others);
  const one = at(first * 5);
  return [one, others[second]! >= wheel[first]! * SECOND ? at(second * 5) : one];
}

export const auraOf = (lights: Lights | null | undefined): Aura | null => (lights ? { one: even(rgb(lights[0])), two: even(rgb(lights[1])), much: 1 } : null);

/** The same light on nibify's own parts (skins.css --nib-aura; --nib-aura-two): its first colour, or its other, clear in a dark room, pale in a light one. */
export function auraColour(aura: Aura | null, scheme: 'dark' | 'light', which: 'one' | 'two' = 'one'): string | null {
  if (!aura) return null;
  const { [which]: light, much } = aura;
  const at = scheme === 'dark' ? 0.44 : 0.74;
  return hex(light.map((v) => (1 + (v - 1) * (0.4 + 0.6 * much)) * at) as RGB);
}
