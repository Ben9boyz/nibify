// What a record is pressed of, drawn pixel by pixel in its cover's colours (parts/Vinyl.svelte): marble that flowed
// outward under the press, ink blooming through clear vinyl, splatter flung from the middle… Every record has its own:
// the pattern grows from its cover's address, so an album looks the same each time and no two are alike. Drawn once, on
// a thread of its own (pressAside.ts), and kept as a picture, so turning it costs nothing. `glass` (the cover itself shows
// through), `picture` (the cover printed on it) and `black` are plain CSS and never come here.
import type { Palette } from './palette';
import { drawnAside } from './pressAside';
import type { Press } from './settings.svelte';

export type Drawn = Exclude<Press, 'glass' | 'black' | 'picture'>;
export const isDrawn = (press: Press): press is Drawn => press !== 'glass' && press !== 'black' && press !== 'picture';

type RGB = [number, number, number];
const parse = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const WHITE: RGB = [1, 1, 1];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const step = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** what a cover is called, whichever size of it is asked for: Spotify's picture id without its size */
export const coverName = (cover: string): string => /^https:\/\/i\.scdn\.co\/image\/[0-9a-f]{16}([0-9a-f]{24})$/i.exec(cover)?.[1] ?? cover;

/** The pressing an album gets from those it may have: always the same one for the same album, with nothing to keep.
 *  Each pressing draws a number for the album and the highest has it, so unticking one moves only the albums that
 *  were on it. */
export function pressOf(cover: string, from: readonly Press[]): Press {
  // (asked for every record on screen each time the song's place is read: worked out once an album)
  const key = `${from.join()} ${cover}`;
  let press = given.get(key);
  if (!press) {
    if (given.size > 200) given.clear();
    given.set(key, (press = drawLots(coverName(cover), from)));
  }
  return press;
}
const given = new Map<string, Press>();
function drawLots(name: string, from: readonly Press[]): Press {
  let best: Press = from[0] ?? 'glass';
  let most = -1;
  for (const press of from) {
    const drawn = randomOf(seedOf(`${press} ${name}`))();
    if (drawn > most) [best, most] = [press, drawn];
  }
  return best;
}

function randomOf(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** smooth noise in the plane, about -1 to 1 */
function noiseOf(random: () => number) {
  const p = new Uint8Array(512);
  const gx = new Float32Array(256);
  const gy = new Float32Array(256);
  const order = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  for (let i = 0; i < 256; i++) {
    p[i] = p[i + 256] = order[i]!;
    const a = random() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const noise = (x: number, y: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const X = xi & 255;
    const Y = yi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = p[p[X]! + Y]!;
    const b = p[p[X + 1]! + Y]!;
    const c = p[p[X]! + Y + 1]!;
    const d = p[p[X + 1]! + Y + 1]!;
    const n0 = gx[a]! * fx + gy[a]! * fy;
    const n1 = gx[b]! * (fx - 1) + gy[b]! * fy;
    const n2 = gx[c]! * fx + gy[c]! * (fy - 1);
    const n3 = gx[d]! * (fx - 1) + gy[d]! * (fy - 1);
    const top = n0 + (n1 - n0) * u;
    return (top + (n2 + (n3 - n2) * u - top) * v) * 1.5;
  };
  /** the same, with finer and finer detail on top */
  const cloud = (x: number, y: number, octaves: number): number => {
    let sum = 0;
    let amp = 0.55;
    for (let o = 0; o < octaves; o++) {
      sum += noise(x, y) * amp;
      const t = x * 1.62 - y * 1.24 + 17.3;
      y = x * 1.24 + y * 1.62 - 9.1;
      x = t;
      amp *= 0.5;
    }
    return sum;
  };
  return { noise, cloud };
}

/** a pressing's colour at a place on the record: x and y -1 to 1, r from the middle; into `out`, red green blue alpha 0-1 */
type Paint = (x: number, y: number, r: number, out: Float64Array) => void;

function painter(press: Drawn, colours: Palette, seed: number): Paint {
  const random = randomOf(seed);
  const { noise, cloud } = noiseOf(random);
  const [deep, main, light] = colours.map(parse) as [RGB, RGB, RGB];
  // each album's own character, not only its own pattern: how bold it's drawn, which way it leans, which colour leads
  const between = (a: number, b: number) => a + (b - a) * random();
  const either = () => (random() < 0.5 ? -1 : 1);
  const lean = between(-0.22, 0.22);
  const put = (out: Float64Array, c: RGB, alpha: number, shade = 1) => {
    out[0] = c[0] * shade;
    out[1] = c[1] * shade;
    out[2] = c[2] * shade;
    out[3] = alpha;
  };

  switch (press) {
    case 'clear': {
      // dyed, see-through: the dye looks deeper where you look through more of it, toward the edge
      const dye = lean < 0 ? mix(main, deep, -lean) : mix(main, light, lean * 1.6);
      const edge = mix(main, deep, 0.35);
      const strong = between(0.28, 0.44);
      const smoke = random() ** 2 * 0.5;
      const f = between(1, 2);
      return (x, y, r, out) => {
        const q = cloud(x * f + 3, y * f, 2);
        const wisp = cloud(x * f + q * 2, y * f - q * 2, 3);
        put(out, mix(dye, edge, step(0.7, 1, r)), clamp(strong + 0.12 * step(0.45, 0.95, r) + 0.3 * step(0.93, 1, r) + wisp * smoke), 1.08);
      };
    }
    case 'translucent': {
      // milky: light gets in but not through, and the milk isn't quite even
      const milk = mix(mix(main, light, between(0, 0.5)), WHITE, between(0.22, 0.5));
      const smoke = mix(main, deep, between(0, 0.35));
      const f = between(0.9, 1.9);
      const curl = between(0.8, 2.4);
      const much = between(0.6, 1.5);
      return (x, y, r, out) => {
        const q = cloud(x * f, y * f, 3);
        const c = cloud(x * f * 1.6 + q * curl, y * f * 1.6 - q * curl, 4);
        put(out, mix(milk, smoke, clamp(0.35 + lean - c * much + 0.35 * step(0.85, 1, r))), clamp(0.72 + c * 0.22));
      };
    }
    case 'solid': {
      const one = lean < 0 ? mix(main, deep, -lean * 1.6) : mix(main, light, lean * 1.4);
      const edge = between(0.1, 0.42);
      const uneven = between(0.03, 0.09);
      return (x, y, r, out) => {
        // one colour right through, deeper toward the edge, and the faintest unevenness of a real pressing
        put(out, mix(one, deep, edge * step(0.5, 1, r)), 1, 1 + cloud(x * 2.4, y * 2.4, 3) * uneven);
      };
    }
    case 'marble': {
      const twist = either() * between(0.3, 2.3);
      const f = between(0.7, 1.35);
      const curl = between(1.3, 2.7);
      const veins = between(0.35, 1);
      const wide = between(0.0014, 0.0075);
      return (x, y, r, out) => {
        // (the puck is pressed from the middle: it all flows outward, turning a little)
        const a = twist * r * r;
        const [s, c] = [Math.sin(a), Math.cos(a)];
        const u = (x * c - y * s) * f;
        const v = (x * s + y * c) * f;
        const q = cloud(u + 1.7, v + 9.2, 3);
        const w = cloud(u * 1.2 + 8.3, v * 1.2 + 2.8, 3);
        const g = cloud(u * 1.4 + q * curl, v * 1.4 + w * curl, 4);
        const body = step(-0.42, 0.42, g + q * 0.35 + lean);
        const vein = Math.exp(-((g - 0.06) ** 2) / wide) * step(-0.15, 0.4, w + 0.15);
        const line = Math.exp(-((g + 0.2 + q * 0.25) ** 2) / 0.0007) * 0.5;
        put(out, mix(mix(mix(deep, main, body), light, clamp(vein * veins)), deep, line), 1, 0.96 + w * 0.12);
      };
    }
    case 'splatter': {
      // (the base; the drops are painted over it, below)
      const base = parse(splashOf(colours, seed).base);
      const smoke = between(0.03, 0.12);
      return (x, y, r, out) => put(out, mix(base, deep, 0.14 * step(0.6, 1, r)), 1, 1 + cloud(x * 2, y * 2, 3) * smoke);
    }
    case 'halo': {
      // colour in colour: one disc pressed into another, feathered where the two ran together
      const at = between(0.62, 0.84);
      const dark = random() < 0.35;
      const rough = between(0.45, 1.5);
      const many = between(1.8, 4.6);
      const drag = either() * between(1, 3.4);
      const seam = between(0.25, 0.75);
      const [a, b, c, d2] = dark ? [mix(main, deep, 0.7), deep, mix(main, light, 0.55), main] : [mix(light, main, 0.1), mix(light, main, 0.45), mix(main, deep, 0.45), deep];
      return (x, y, r, out) => {
        const [cx, cy] = [x / r, y / r];
        const fibre = (cloud(cx * many + r * drag, cy * many - r * drag, 3) * 0.1 + noise(cx * 1.6 + 5, cy * 1.6) * 0.05) * rough + cloud(x * 9, y * 9, 2) * 0.012;
        const d = r - at + fibre;
        const outside = step(-0.055, 0.07, d);
        const ring = Math.exp(-(d * d) / 0.0009);
        const inner = mix(b, a, step(0.45, at, r));
        const outer = mix(c, d2, step(at, at + 0.2, r));
        put(out, mix(mix(inner, outer, outside), mix(light, WHITE, 0.35), ring * seam), 1, 1 + fibre * 0.5);
      };
    }
    case 'swirl': {
      const arms = 1 + Math.floor(random() * 4);
      const turn = either() * between(1.6, 5);
      const loose = between(0.5, 1.7);
      const fine = between(3.5, 7);
      const bright = between(0.1, 0.42);
      return (x, y, r, out) => {
        const wob = cloud(x * 1.7, y * 1.7, 3);
        const t = Math.atan2(y, x) + turn * Math.log(r + 0.12) + wob * loose;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        const arm = Math.sin(t * arms + noise(c * 1.4 + 4, s * 1.4) * 1.6);
        // (strands drawn out along the arms, as a stirred colour is)
        const strand = cloud(c * fine + r * 0.8, s * fine - r * 0.8, 4);
        const f = arm * 0.62 + strand * 0.85 + lean;
        const col = mix(deep, main, step(-0.75, 0.15, f));
        put(out, mix(col, light, step(bright, bright + 0.7, f) * 0.92), 1, 0.97 + strand * 0.14);
      };
    }
    case 'glow': {
      // glow in the dark: a pale, waxy vinyl lit from within, strongest by the label
      const wax = mix(light, WHITE, between(0.15, 0.5));
      const skin = mix(main, light, between(0.15, 0.65));
      const reach = between(0.85, 1.25);
      const mottle = between(0.15, 0.75);
      const f = between(1.2, 2.6);
      return (x, y, r, out) => {
        const c = cloud(x * f + 2, y * f, 4);
        put(out, mix(wax, skin, clamp(step(0.42, reach, r) - c * mottle)), 1, 1.04 + c * 0.05);
      };
    }
    case 'ink': {
      // drops of ink let into clear, milky vinyl: each blooms outward in folds, thin where it's spread and dark where
      // it gathered; two inks over each other darken, as ink does (light goes through both)
      const paper = mix(light, WHITE, between(0.35, 0.8));
      const soak = (c: RGB): RGB => c.map((v) => -Math.log(Math.max(0.03, v))) as RGB;
      const inks = [soak(mix(deep, [0, 0, 0], 0.15)), soak(main)];
      const n = 3 + Math.floor(random() * 6);
      // (a few great blooms, or many small ones; mostly the dark ink, or mostly the colour)
      const large = 1.5 - n * 0.09;
      const darker = between(0.15, 0.85);
      const flow = between(0.7, 1.45);
      const first = random() * Math.PI * 2;
      const drops = Array.from({ length: n }, (_, i) => {
        const a = first + (i / n) * Math.PI * 2 + (random() - 0.5) * 0.8;
        const from = 0.56 + random() * 0.38;
        return { x: Math.cos(a) * from, y: Math.sin(a) * from, size: (0.24 + random() * random() * 0.46) * large, ink: inks[random() < darker ? 0 : 1]!, strong: 0.7 + random() * 0.8, ox: random() * 50, oy: random() * 50 };
      });
      return (x, y, _r, out) => {
        // (carried twice by slow currents, so the edges trail off in long soft folds, not curls)
        const ax = cloud(x * 1.15 + 11, y * 1.15 + 3, 2);
        const ay = cloud(x * 1.15 - 7, y * 1.15 + 21, 2);
        const bx = cloud(x * 1.7 + ax * 1.9 + 4, y * 1.7 + ay * 1.9, 3);
        const by = cloud(x * 1.7 + ax * 1.9 - 13, y * 1.7 + ay * 1.9 + 6, 3);
        const wx = x + (ax * 0.3 + bx * 0.3) * flow;
        const wy = y + (ay * 0.3 + by * 0.3) * flow;
        const fine = cloud(wx * 7, wy * 7, 2);
        let [r0, g0, b0] = [0, 0, 0];
        for (const d of drops) {
          const far = Math.hypot(wx - d.x, wy - d.y) / d.size;
          if (far > 2) continue;
          // the bloom, thick and thin in it, the line it dries to, and veils let go beyond
          const body = 1 - step(0.1, 1.05, far + fine * 0.05);
          const veil = 1 - Math.abs(noise(wx * 2.6 + d.ox + bx * 2.2, wy * 2.6 + d.oy + by * 2.2));
          const brim = Math.exp(-((far + fine * 0.05 - 0.98) ** 2) / 0.0022);
          const wisp = veil ** 7 * (1 - step(0.8, 2, far));
          const k = d.strong * (body * (0.3 + 1.1 * veil ** 3) + brim * 0.2 + wisp * 0.6);
          r0 += k * d.ink[0];
          g0 += k * d.ink[1];
          b0 += k * d.ink[2];
        }
        const haze = 1 + fine * 0.03;
        out[0] = paper[0] * haze * Math.exp(-r0);
        out[1] = paper[1] * haze * Math.exp(-g0);
        out[2] = paper[2] * haze * Math.exp(-b0);
        // (clear vinyl between the drops, solid where there's ink)
        out[3] = clamp(0.8 + (r0 + g0 + b0) * 0.12);
      };
    }
    case 'galaxy': {
      // a night sky: clouds of the cover's colours along loose arms, dark lanes through them, and stars
      const night = mix(mix(deep, [0, 0, 0], 0.72), [0.02, 0.02, 0.07], 0.45);
      const arms = 1 + Math.floor(random() * 3);
      const turn = either() * between(1.2, 3.2);
      const f = between(1.3, 2.2);
      const many = between(0.16, 0.34);
      const bright = between(0.8, 1.15);
      const cells = 44;
      const at = seed & 0xffff;
      return (x, y, r, out) => {
        const q = cloud(x * f + 5, y * f - 3, 3);
        const t = Math.atan2(y, x) + turn * Math.log(r + 0.1) + q * 1.9;
        const arm = 0.5 + 0.5 * Math.sin(t * arms);
        const gas = cloud(x * f * 1.7 + q * 1.6, y * f * 1.7 - q * 1.6, 5);
        const lane = 1 - 0.75 * Math.exp(-((gas - 0.02) ** 2) / 0.004);
        const thick = clamp(arm * 0.75 + gas * 1.1 - 0.12) * lane * bright;
        const c = mix(mix(night, main, clamp(thick * 1.15)), light, step(0.55, 1.15, thick + q * 0.35));
        // (a star or none to a square of the sky, each its own size and place in it)
        const [sx, sy] = [(x + 1) * cells, (y + 1) * cells];
        const [cx, cy] = [Math.floor(sx), Math.floor(sy)];
        let h = Math.imul(cx * 374761 + cy * 668265 + at, 1274126177);
        h = (h ^ (h >>> 13)) >>> 0;
        let star = 0;
        if ((h & 1023) / 1023 < many) {
          const big = ((h >>> 10) & 255) / 255;
          const size = 0.1 + big ** 6 * 0.24;
          const far = Math.hypot(sx - cx - 0.3 - 0.4 * (((h >>> 18) & 127) / 127), sy - cy - 0.3 - 0.4 * (((h >>> 25) & 127) / 127));
          star = Math.exp(-((far / size) ** 2)) * (0.35 + 0.65 * big);
        }
        put(out, mix(c, mix(WHITE, light, 0.2), clamp(star)), 1);
      };
    }
    case 'burst': {
      // a sunburst: two colours run out from the label in rays, no two as wide, soft where they met
      const many = between(2.6, 7);
      const sway = either() * between(0, 0.9);
      const soft = between(0.05, 0.2);
      const long = between(0.55, 1.1);
      const [a, b] = random() < 0.5 ? [mix(main, deep, 0.15), light] : [deep, mix(main, light, 0.35)];
      return (x, y, r, out) => {
        const s = sway * (r - 0.4);
        const [cx, cy] = [(x * Math.cos(s) - y * Math.sin(s)) / r, (x * Math.sin(s) + y * Math.cos(s)) / r];
        // (rays: only the direction counts, a little ragged on the way out)
        const ray = noise(cx * many + 3, cy * many) + noise(cx * many * 2.3 - 7, cy * many * 2.3 + r * 0.5) * 0.5 + noise(cx * many * 6, cy * many * 6 + r) * 0.16;
        const fire = step(-soft, soft, ray + lean * 0.6 - (r - 0.55) * 0.28 * long);
        const heart = Math.exp(-((r - 0.4) ** 2) / 0.012);
        const col = mix(mix(a, b, fire), mix(light, WHITE, 0.3), heart * 0.5);
        put(out, mix(col, deep, 0.22 * step(0.75, 1, r)), 1, 1 + ray * 0.06);
      };
    }
    case 'split': {
      // two, three or four colours side by side, run into each other a little where the press closed on them
      const n = 2 + Math.floor(random() * 3);
      const from = random() * Math.PI * 2;
      const run = between(0.05, 0.22);
      const drag = either() * between(0, 0.7);
      const set = random() < 0.5 ? [deep, light, main, mix(light, WHITE, 0.45)] : [main, mix(light, WHITE, 0.35), deep, light];
      const f = between(1, 2);
      return (x, y, r, out) => {
        const w = cloud(x * f, y * f, 2) + cloud(x * 7, y * 7, 2) * 0.05;
        const t = ((((Math.atan2(y, x) + from + w * run * 2.2 + drag * (r - 0.4)) / (Math.PI * 2)) % 1) + 1) % 1;
        const place = t * n;
        const i = Math.floor(place) % n;
        const part = place - Math.floor(place);
        // (as wide a seam at the label as at the edge)
        const seam = (0.045 * n) / (Math.PI * 2 * r);
        const c = mix(set[i]!, set[(i + 1) % n]!, step(1 - seam, 1 + seam, part));
        const before = mix(set[(i + n - 1) % n]!, c, step(-seam, seam, part));
        put(out, mix(before, deep, 0.1 * step(0.8, 1, r)), 1, 1 + w * 0.05);
      };
    }
    case 'smoke': {
      // black smoke caught in tinted clear vinyl: long folds, thick by turns, nothing at all between them
      const dye = mix(main, light, between(0.2, 0.7));
      const soot = mix(deep, [0, 0, 0], 0.72);
      const f = between(0.75, 1.3);
      const much = between(0.75, 1.25);
      const twist = either() * between(0.4, 1.8);
      return (x, y, r, out) => {
        const a = twist * r;
        const u = (x * Math.cos(a) - y * Math.sin(a)) * f;
        const v = (x * Math.sin(a) + y * Math.cos(a)) * f;
        const q = cloud(u + 2.1, v + 7.7, 3);
        const w = cloud(u - 6.4, v + 1.3, 3);
        const g = cloud(u * 1.5 + q * 2.4, v * 1.5 + w * 2.4, 5);
        const fold = (1 - Math.abs(noise(u * 2 + w * 3, v * 2 - q * 3))) ** 4;
        const thick = clamp(step(-0.3, 0.5, g + lean * 0.6) * 1.05 * much + fold * 0.6 * step(-0.6, 0.2, g + q));
        put(out, mix(dye, soot, thick), clamp(0.42 + 0.14 * step(0.85, 1, r) + thick * 0.62), 1.04);
      };
    }
    case 'agate': {
      // cut stone: bands laid round one or two hearts, each its own width and shade, a pale line now and then
      const hearts = Array.from({ length: 1 + Math.floor(random() * 2.4) }, () => {
        const a = random() * Math.PI * 2;
        const d = 0.3 + random() * 0.6;
        return [Math.cos(a) * d, Math.sin(a) * d] as const;
      });
      const bands = between(7, 13);
      const rough = between(0.22, 0.5);
      const f = between(0.8, 1.4);
      const shades = Array.from({ length: 24 }, () => {
        const pick = random();
        const c = pick < 0.34 ? mix(deep, main, random() * 0.5) : pick < 0.72 ? mix(main, light, random() * 0.6) : mix(light, WHITE, random() * 0.55);
        return c;
      });
      return (x, y, r, out) => {
        let near = 9;
        for (const [hx, hy] of hearts) near = Math.min(near, Math.hypot(x - hx, y - hy));
        const d = near + (cloud(x * f, y * f, 2) + cloud(x * 5, y * 5, 2) * 0.07) * rough;
        const place = Math.max(0, d + 0.6) * bands;
        const i = Math.floor(place);
        const part = place - i;
        const c = mix(shades[i % 24]!, shades[(i + 1) % 24]!, step(0.82, 1, part));
        const line = Math.exp(-((part - 0.9) ** 2) / 0.0022) * (i % 3 ? 0.2 : 0.75);
        // (finer layers within each band)
        const fine = Math.sin(place * 23) * 0.035 + Math.sin(place * 57) * 0.02;
        put(out, mix(c, mix(light, WHITE, 0.6), line), 1, 0.98 + fine);
      };
    }
  }
}

/** Fills rows `from` to `to` of a `size` × `size` picture (RGBA bytes). The label's place is left empty. */
export function paintRows(data: Uint8ClampedArray, size: number, paint: Paint, from: number, to: number): void {
  const out = new Float64Array(4);
  for (let j = from; j < to; j++) {
    const y = ((j + 0.5) / size) * 2 - 1;
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * 2 - 1;
      const r = Math.sqrt(x * x + y * y);
      if (r > 1.01 || r < 0.4) continue;
      paint(x, y, r, out);
      const k = (j * size + i) * 4;
      data[k] = out[0]! * 255;
      data[k + 1] = out[1]! * 255;
      data[k + 2] = out[2]! * 255;
      data[k + 3] = out[3]! * 255;
    }
  }
}
export { painter };

/** a splatter's own mix: what it's pressed of, what's flung on it, how much, how big, and how it was spinning */
function splashOf(colours: Palette, seed: number) {
  const random = randomOf(seed ^ 0x2545f491);
  const lead = random();
  const base = lead < 0.5 ? 1 : lead < 0.8 ? 0 : 2;
  const others = [0, 1, 2].filter((i) => i !== base).map((i) => colours[i]!);
  if (random() < 0.5) others.reverse();
  return { base: colours[base]!, inks: random() < 0.25 ? [others[0]!] : [others[0]!, others[0]!, others[1]!], drops: Math.round(350 + random() * 900), big: 0.6 + random() * 0.9, skew: (random() - 0.5) * 1.3, long: 0.3 + random() * 1.5 };
}

/** Splatter's drops: flung from the middle, long in the direction they flew, fine spray between them. */
export function splash(g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, size: number, colours: Palette, seed: number): void {
  const random = randomOf(seed ^ 0x5bd1e995);
  const R = size / 2;
  const own = splashOf(colours, seed);
  g.save();
  g.translate(R, R);
  for (let i = 0; i < own.drops; i++) {
    const big = i < own.drops * 0.066;
    const mid = !big && i < own.drops * 0.31;
    const a = random() * Math.PI * 2;
    const at = 0.42 + random() * 0.6;
    const w = R * own.big * (big ? 0.009 + random() ** 2 * 0.03 : mid ? 0.004 + random() * 0.008 : 0.0016 + random() * 0.004);
    const long = w * (big ? 1 + random() ** 2 * 16 * own.long : mid ? 1 + random() ** 2 * 14 * own.long : 1 + random() * 2);
    g.save();
    g.rotate(a);
    g.translate(at * R, 0);
    g.rotate(own.skew + (random() - 0.5) * 0.24);
    g.fillStyle = own.inks[i % own.inks.length]!;
    g.globalAlpha = big ? 0.94 : 0.86;
    // a drop: a thin tail toward the middle, a round uneven head outward
    const fat = 0.8 + random() * 0.4;
    g.beginPath();
    g.moveTo(-long, 0);
    g.bezierCurveTo(-long * 0.5, -w * 0.55, -w * 0.7, -w * fat, 0, -w);
    g.bezierCurveTo(w * 1.25, -w * fat, w * 1.25, w * 0.85, 0, w);
    g.bezierCurveTo(-w * 0.7, w, -long * 0.5, w * 0.5, -long, 0);
    g.fill();
    if (big)
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.arc(w * (1.6 + random() * 5), (random() - 0.5) * w * 3.4, w * (0.1 + random() * 0.24), 0, 7);
        g.fill();
      }
    g.restore();
  }
  g.restore();
}

// ── the pictures, drawn a little at a time and kept ──
const SIZES = [192, 400, 720] as const;
const KEPT = 36;
const SLICE_MS = 5;
const kept = new Map<string, Promise<string | null>>();
/** the last record drawn at each size */
const asked = new Map<number, string>();
const rest = () => new Promise<void>((go) => setTimeout(go));

async function draw(press: Drawn, colours: Palette, seed: number, size: number): Promise<string | null> {
  const aside = await drawnAside({ press, colours, seed, size });
  const blob = aside instanceof Blob ? aside : await packedHere(aside, press, colours, seed, size);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  // (ready to show at once, so the record never blinks)
  await Object.assign(new Image(), { src: url }).decode().catch(() => {});
  return url;
}

/** how a record's picture is packed */
export const packed = { type: 'image/webp', quality: 0.92 };
/** the picture packed on this thread, from the other's pixels or its own (kept off the graphics card: reading a picture
 *  back from there, the window stands still until the card gets to it) */
async function packedHere(pixels: Exclude<Awaited<ReturnType<typeof drawnAside>>, Blob>, press: Drawn, colours: Palette, seed: number, size: number): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.putImageData(pixels ? new ImageData(pixels, size, size) : await drawnHere(g.createImageData(size, size), press, colours, seed), 0, 0);
  if (press === 'splatter') splash(g, size, colours, seed);
  return new Promise((done) => canvas.toBlob(done, packed.type, packed.quality));
}

/** the same sums on this thread, a few milliseconds at a time */
async function drawnHere(picture: ImageData, press: Drawn, colours: Palette, seed: number): Promise<ImageData> {
  const size = picture.width;
  const paint = painter(press, colours, seed);
  await rest();
  let since = performance.now();
  for (let row = 0; row < size; row += 4) {
    paintRows(picture.data, size, paint, row, Math.min(size, row + 4));
    if (performance.now() - since > SLICE_MS) {
      await rest();
      since = performance.now();
    }
  }
  return picture;
}

/** the pictures records on screen are wearing, and those of them no longer kept: gone once they're taken off */
const inUse = new Map<string, number>();
const letGo = new Set<string>();
/** A record wears the picture until what this returns is called. */
export function wearPicture(url: string): () => void {
  inUse.set(url, (inUse.get(url) ?? 0) + 1);
  return () => {
    const left = inUse.get(url)! - 1;
    if (left) return void inUse.set(url, left);
    inUse.delete(url);
    if (letGo.delete(url)) URL.revokeObjectURL(url);
  };
}

/** The picture of a pressing, for a record `width` pixels wide on screen; null where it can't be drawn. */
export function pressingPicture(press: Drawn, colours: Palette, name: string, width: number): Promise<string | null> {
  const size = SIZES.find((s) => s >= width) ?? SIZES[SIZES.length - 1]!;
  asked.set(size, coverName(name));
  name = coverName(name);
  const key = `${press} ${colours.join()} ${name} ${size}`;
  const had = kept.get(key);
  if (had) {
    // (used again: kept longest)
    kept.delete(key);
    kept.set(key, had);
    return had;
  }
  const drawn = draw(press, colours, seedOf(name), size).catch(() => null);
  kept.set(key, drawn);
  if (kept.size > KEPT) {
    const [oldest, url] = kept.entries().next().value!;
    kept.delete(oldest);
    void url.then((u) => u && (inUse.has(u) ? letGo.add(u) : URL.revokeObjectURL(u)));
  }
  return drawn;
}

/** A record that will play soon, drawn ahead at the sizes the playing one is shown at now, one after another. */
export async function pressingAhead(press: Drawn, colours: Palette, name: string, now: string): Promise<void> {
  const sizes = [...asked].filter(([, last]) => last === coverName(now)).map(([size]) => size);
  for (const size of sizes) {
    await pressingPicture(press, colours, name, size);
    asked.set(size, coverName(now));
  }
}
