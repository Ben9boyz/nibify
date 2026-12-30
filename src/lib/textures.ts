// What a theme's room is made of (lib/themes.ts): paper, wood, brushed metal, suede, linen, or a night sky. One small tile
// each, drawn here once from noise that runs on into itself, light and dark flecks only, so it goes on any colour. Laid over
// its panels as a picture that repeats (nibify.css --nib-texture), which costs no more than any other.
import { isPainted, type Painted, type Theme } from './themes';

export type Material = 'stars' | 'wood' | 'suede' | 'metal' | 'paper' | 'linen';
export const MATERIAL: Record<Painted, Material> = { midnight: 'stars', starlight: 'stars', forest: 'wood', sunset: 'suede', jazz: 'suede', noir: 'metal', paper: 'paper', blossom: 'linen', tide: 'suede', rain: 'metal', dune: 'paper' };
/** how wide its tile is, in pixels: enough that it isn't seen to repeat */
export const TILE: Record<Material, number> = { stars: 512, wood: 512, suede: 256, metal: 512, paper: 384, linen: 240 };
/** no fleck is stronger than this (0 to 1), but for the stars: text lies on it */
export const MOST = 0.07;

const TURN = 2 * Math.PI;
/** the same numbers each time */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** soft noise from -1 to 1 over a tile `n` wide that repeats, `across` by `down` lumps to it; `lean`: how many tiles
 *  over it has moved by its foot. A pixel each, row by row: what's the same down a column is reckoned once. */
function noise(n: number, across: number, down: number, roll: () => number, { lean = 0, times = 1 } = {}): Float32Array {
  const at = Float32Array.from({ length: across * down }, () => roll() * 2 - 1);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const out = new Float32Array(n * n);
  const lump = new Int32Array(n);
  const part = new Float32Array(n);
  for (let x = 0; x < n; x++) {
    const on = (x / n) * across;
    lump[x] = Math.floor(on);
    part[x] = ease(on - Math.floor(on));
  }
  for (let y = 0; y < n; y++) {
    const on = (((y / n) * times) % 1) * down;
    const j = Math.floor(on);
    const t = ease(on - j);
    const [row, below, off] = [j * across, ((j + 1) % down) * across, y * lean];
    for (let x = 0; x < n; x++) {
      const k = (x + off) % n;
      const i = lump[k]!;
      const i2 = i + 1 === across ? 0 : i + 1;
      const s = part[k]!;
      const top = at[row + i]! + (at[row + i2]! - at[row + i]!) * s;
      const foot = at[below + i]! + (at[below + i2]! - at[below + i]!) * s;
      out[y * n + x] = top + (foot - top) * t;
    }
  }
  return out;
}

/** Each pixel of the tile, -1 (dark) to 1 (light), 0 where nothing's laid on. */
export function flecks(material: Material): Float32Array {
  const n = TILE[material];
  const out = new Float32Array(n * n);
  const roll = dice(n + material.length);
  const each = (f: (i: number, x: number, y: number) => number) => {
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) out[i] = f(i, x, y);
  };
  /** adds to a pixel, round the edges to the other side */
  const put = (x: number, y: number, a: number) => {
    const i = (((Math.round(y) % n) + n) % n) * n + (((Math.round(x) % n) + n) % n);
    out[i] = out[i]! + a;
  };
  if (material === 'paper') {
    const [cloud, pulp, tooth] = [noise(n, 6, 6, roll), noise(n, 64, 64, roll), noise(n, n / 2, n / 2, roll)];
    // (lit from the top left, as pressed paper is: its height's slope)
    const high = pulp.map((h, i) => h * 0.6 + tooth[i]! * 0.42);
    each((i, x, y) => (high[i]! - high[((y + 1) % n) * n + ((x + 1) % n)]!) * 0.58 + cloud[i]! * 0.14 + (roll() - 0.5) * 0.24);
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
    const [wander, close, fine, pore] = [noise(n, 3, 7, roll), noise(n, 2, 9, roll), noise(n, 5, n / 2, roll), noise(n, 26, n / 2, roll)];
    each((i, _x, y) => {
      const ring = 0.5 + 0.5 * Math.sin(TURN * ((y / n) * 11 + wander[i]! * 0.95));
      return -(ring ** 7) * (0.72 + 0.35 * close[i]!) + 0.24 * fine[i]! - Math.max(0, pore[i]! - 0.5) * 0.9 + 0.12;
    });
  } else if (material === 'metal') {
    // brushed: long strokes, each row its own
    const [long, short, band] = [noise(n, 3, n, roll), noise(n, 14, n, roll), noise(n, 2, 12, roll)];
    each((i) => long[i]! * 0.55 + short[i]! * 0.42 + band[i]! * 0.1);
  } else if (material === 'suede') {
    // a nap stroked this way and that, and fine as dust
    const [stroke, nap, dust] = [noise(n, 5, 5, roll, { lean: 1 }), noise(n, 40, 40, roll, { lean: 1, times: 2 }), noise(n, n / 2, n / 2, roll)];
    each((i) => stroke[i]! * 0.3 + nap[i]! * 0.24 + dust[i]! * 0.5 + (roll() - 0.5) * 0.4);
  } else if (material === 'linen') {
    // over and under, no two threads as thick
    const THREAD = 4;
    const of = n / THREAD;
    const thick = [0, 1].map(() => Array.from({ length: of }, () => 0.6 + roll() * 0.8));
    const slub = [noise(n, 8, of, roll), noise(n, of, 8, roll)];
    each((at, x, y) => {
      const [i, j] = [Math.floor(x / THREAD), Math.floor(y / THREAD)];
      const over = (i + j) % 2 === 0;
      const across = Math.sin((Math.PI * ((over ? y : x) % THREAD + 0.5)) / THREAD);
      const t = over ? thick[0]![j]! * (1 + 0.6 * slub[0]![at]!) : thick[1]![i]! * (1 + 0.6 * slub[1]![at]!);
      return (across - 0.62) * 1.25 * t + (over ? 0.1 : -0.1);
    });
  } else {
    // the night: a breath of cloud, and stars, few of them bright
    const [mist, wisp] = [noise(n, 4, 4, roll), noise(n, 9, 9, roll)];
    each((i) => Math.max(0, mist[i]! * 0.7 + wisp[i]! * 0.35) * 0.3);
    for (let s = 0; s < 230; s++) {
      const [x, y, big] = [roll() * n, roll() * n, Math.pow(roll(), 7)];
      put(x, y, 0.8 + big * 3.8);
      if (big > 0.25) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) put(x + dx, y + dy, big * 1.3);
    }
  }
  return out;
}
/** how much of itself each lays on: a light room shows dark flecks more */
const STRONG: Record<Material, number> = { stars: 0.1, wood: 0.036, suede: 0.04, metal: 0.045, paper: 0.05, linen: 0.035 };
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

const drawn = new Map<Material, Promise<string>>();
const free = () => new Promise<void>((go) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => go(), { timeout: 1500 }) : setTimeout(go, 60)));
/** The theme's tile as a CSS picture (`url(…)`); 'none' where nothing can be drawn. Drawn the first time it's asked for, once the
 *  window has nothing else to do: it's faint, and working out its pixels held up the change of theme and the start. */
export function textureOf(theme: Theme): Promise<string> {
  if (!isPainted(theme)) return Promise.resolve('none');
  const material = MATERIAL[theme];
  let tile = drawn.get(material);
  if (!tile) drawn.set(material, (tile = draw(material)));
  return tile;
}
async function draw(material: Material): Promise<string> {
  await free();
  const n = TILE[material];
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return 'none';
  const picture = g.createImageData(n, n);
  picture.data.set(tileOf(material));
  await free();
  g.putImageData(picture, 0, 0);
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done));
  return blob ? `url("${URL.createObjectURL(blob)}")` : 'none';
}
