// What a theme's room is made of (lib/themes.ts): paper, wood, brushed metal, suede, linen, or a night sky. One small tile
// each, drawn here once from noise that runs on into itself, light and dark flecks only, so it goes on any colour. Laid over
// the room and its panels as a picture that repeats (nibify.css --nib-texture), which costs no more than any other.
import type { Theme } from './themes';

export type Material = 'stars' | 'wood' | 'suede' | 'metal' | 'paper' | 'linen';
export const MATERIAL: Record<Theme, Material> = { midnight: 'stars', forest: 'wood', sunset: 'suede', noir: 'metal', paper: 'paper', blossom: 'linen' };
/** how wide its tile is, in pixels: enough that it isn't seen to repeat */
export const TILE: Record<Material, number> = { stars: 512, wood: 512, suede: 256, metal: 512, paper: 384, linen: 240 };
/** no fleck is stronger than this (0 to 1), but for the stars: text lies on it */
export const MOST = 0.13;

const TURN = 2 * Math.PI;
/** the same numbers each time */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** soft noise from -1 to 1 that repeats across the tile, `across` by `down` lumps to it */
function noise(across: number, down: number, roll: () => number): (u: number, v: number) => number {
  const at = Float32Array.from({ length: across * down }, () => roll() * 2 - 1);
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * across;
    const y = (((v % 1) + 1) % 1) * down;
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [s, t] = [ease(x - i), ease(y - j)];
    const [i2, row, row2] = [(i + 1) % across, (j % down) * across, ((j + 1) % down) * across];
    const top = at[row + (i % across)]! * (1 - s) + at[row + i2]! * s;
    const foot = at[row2 + (i % across)]! * (1 - s) + at[row2 + i2]! * s;
    return top * (1 - t) + foot * t;
  };
}

/** Each pixel of the tile, -1 (dark) to 1 (light), 0 where nothing's laid on. */
export function flecks(material: Material): Float32Array {
  const n = TILE[material];
  const out = new Float32Array(n * n);
  const roll = dice(n + material.length);
  const each = (f: (x: number, y: number, u: number, v: number) => number) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * n + x] = f(x, y, x / n, y / n);
  };
  /** adds to a pixel, round the edges to the other side */
  const put = (x: number, y: number, a: number) => {
    const i = (((Math.round(y) % n) + n) % n) * n + (((Math.round(x) % n) + n) % n);
    out[i] = out[i]! + a;
  };
  if (material === 'paper') {
    const [cloud, pulp, tooth] = [noise(6, 6, roll), noise(64, 64, roll), noise(n / 2, n / 2, roll)];
    // (lit from the top left, as pressed paper is: its height's slope)
    const high = (u: number, v: number) => pulp(u, v) * 0.6 + tooth(u, v) * 0.42;
    each((_x, _y, u, v) => (high(u, v) - high(u + 1.2 / n, v + 1.2 / n)) * 0.5 + cloud(u, v) * 0.14 + (roll() - 0.5) * 0.24);
    // its fibres, short and bent
    for (let f = 0; f < 340; f++) {
      let [x, y, way] = [roll() * n, roll() * n, roll() * TURN];
      const [bend, tone, long] = [(roll() - 0.5) * 0.16, roll() < 0.62 ? -0.34 : 0.4, 9 + roll() * 24];
      for (let k = 0; k < long; k++) {
        put(x, y, tone * Math.sin((Math.PI * k) / long));
        x += Math.cos(way);
        y += Math.sin(way);
        way += bend;
      }
    }
  } else if (material === 'wood') {
    // the rings, cut along: lines that wander together, closer and wider, and the pores
    const [wander, close, fine, pore] = [noise(3, 7, roll), noise(2, 9, roll), noise(5, n / 2, roll), noise(26, n / 2, roll)];
    each((_x, _y, u, v) => {
      const ring = Math.sin(TURN * (v * 11 + wander(u, v) * 0.95));
      return -Math.pow(0.5 + 0.5 * ring, 7) * (0.72 + 0.35 * close(u, v)) + 0.24 * fine(u, v) - Math.max(0, pore(u, v) - 0.5) * 0.9 + 0.12;
    });
  } else if (material === 'metal') {
    // brushed: long strokes, each row its own
    const [long, short, band] = [noise(3, n, roll), noise(14, n, roll), noise(2, 12, roll)];
    each((_x, _y, u, v) => long(u, v) * 0.55 + short(u, v) * 0.42 + band(u, v) * 0.1);
  } else if (material === 'suede') {
    // a nap stroked this way and that, and fine as dust
    const [stroke, nap, dust] = [noise(5, 5, roll), noise(40, 40, roll), noise(n / 2, n / 2, roll)];
    each((_x, _y, u, v) => stroke(u + v, v) * 0.3 + nap(u + v, v * 2) * 0.24 + dust(u, v) * 0.5 + (roll() - 0.5) * 0.4);
  } else if (material === 'linen') {
    // over and under, no two threads as thick
    const THREAD = 4;
    const of = n / THREAD;
    const thick = [0, 1].map(() => Array.from({ length: of }, () => 0.6 + roll() * 0.8));
    const slub = [noise(8, of, roll), noise(of, 8, roll)];
    each((x, y, u, v) => {
      const [i, j] = [Math.floor(x / THREAD), Math.floor(y / THREAD)];
      const over = (i + j) % 2 === 0;
      const across = Math.sin((Math.PI * ((over ? y : x) % THREAD + 0.5)) / THREAD);
      const t = over ? thick[0]![j]! * (1 + 0.6 * slub[0]!(u, v)) : thick[1]![i]! * (1 + 0.6 * slub[1]!(u, v));
      return (across - 0.62) * 1.25 * t + (over ? 0.1 : -0.1);
    });
  } else {
    // the night: a breath of cloud, and stars, few of them bright
    const mist = [noise(4, 4, roll), noise(9, 9, roll)];
    each((_x, _y, u, v) => Math.max(0, mist[0]!(u, v) * 0.7 + mist[1]!(u, v) * 0.35) * 0.3);
    for (let s = 0; s < 230; s++) {
      const [x, y, big] = [roll() * n, roll() * n, Math.pow(roll(), 7)];
      put(x, y, 0.8 + big * 3.8);
      if (big > 0.25) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) put(x + dx, y + dy, big * 1.3);
    }
  }
  return out;
}
/** how much of itself each lays on: a light room shows dark flecks more */
const STRONG: Record<Material, number> = { stars: 0.13, wood: 0.12, suede: 0.075, metal: 0.085, paper: 0.12, linen: 0.085 };
/** The tile as it's painted: white or black, more or less see-through. */
export function tileOf(material: Material): Uint8ClampedArray {
  const f = flecks(material);
  const px = new Uint8ClampedArray(f.length * 4);
  const roll = dice(7);
  const most = material === 'stars' ? 0.6 : MOST;
  for (let i = 0; i < f.length; i++) {
    const c = f[i]! > 0 ? 255 : 0;
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = c;
    // (in steps of three, which no one sees, and half the size)
    // (not the night's cloud, which would show its edges)
    const step = material === 'stars' ? 1 : 3;
    px[i * 4 + 3] = Math.round((Math.min(most, Math.abs(f[i]!) * STRONG[material]) * 255 + (step === 1 ? roll() - 0.5 : 0)) / step) * step;
  }
  return px;
}

const drawn = new Map<Theme, string>();
/** The theme's tile as a CSS picture (`url(…)`); 'none' where nothing can be drawn. Drawn the first time it's asked for. */
export function textureOf(theme: Theme): string {
  const known = drawn.get(theme);
  if (known) return known;
  const n = TILE[MATERIAL[theme]];
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return 'none';
  const picture = g.createImageData(n, n);
  picture.data.set(tileOf(MATERIAL[theme]));
  g.putImageData(picture, 0, 0);
  const url = `url("${c.toDataURL()}")`;
  drawn.set(theme, url);
  return url;
}
