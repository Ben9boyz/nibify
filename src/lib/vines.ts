// What grows round Forest's player: a tree's branches, rooted where the Now Playing panel and the bottom bar meet. Two limbs go up
// the panel's sides and a little way in over its top, one runs along the bar's upper edge and gets thinner as it goes. Wood, not a
// string: thick at the root, bent, knotted, with bark along it, a younger one winding round, forks and twigs, and leaves in
// the playing album's two colours (nibify.css .nib-vines). Only worked out here, as SVG; lib/vinesOn.svelte.ts lays it.

/** how far it may reach outside what it grows round, px */
export const PAD = 26;
export type Round = 'panel' | 'bar';
type Point = readonly [x: number, y: number];
/** a place along an edge: where, which way it goes there, and which way is out */
interface Spot {
  at: Point;
  way: number;
  out: Point;
}

/** the same numbers each time: a window made wider keeps its tree */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** a slow wander from -1 to 1 along a line, a bend every `every` px */
function wander(roll: () => number, every: number): (s: number) => number {
  const at: number[] = [];
  const of = (i: number) => (at[i] ??= ((): number => {
    while (at.length < i) at.push(roll() * 2 - 1);
    return roll() * 2 - 1;
  })());
  return (s) => {
    const i = Math.floor(s / every);
    const t = s / every - i;
    const [a, b] = [of(i), of(i + 1)];
    return a + (b - a) * t * t * (3 - 2 * t);
  };
}
const n = (v: number) => `${+v.toFixed(1)}`;
const xy = ([x, y]: Point) => `${n(x)} ${n(y)}`;

/** An edge as spots STEP apart: straight pieces with a round corner between them, out to the left of the way it goes (`side` 1) or to the right (-1). */
const STEP = 8;
function along(corners: Point[], round: number, side: 1 | -1): Spot[] {
  const line: Point[] = [];
  const put = (a: Point, b: Point) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0; s < long; s += STEP) line.push([a[0] + ((b[0] - a[0]) * s) / long, a[1] + ((b[1] - a[1]) * s) / long]);
  };
  let from = corners[0]!;
  for (let i = 1; i < corners.length; i++) {
    const [p, q, next] = [corners[i - 1]!, corners[i]!, corners[i + 1]];
    if (!next) {
      put(from, q);
      break;
    }
    const [inLong, outLong] = [Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(next[0] - q[0], next[1] - q[1])];
    const r = Math.min(round, inLong / 2, outLong / 2);
    const a: Point = [q[0] - ((q[0] - p[0]) * r) / inLong, q[1] - ((q[1] - p[1]) * r) / inLong];
    const b: Point = [q[0] + ((next[0] - q[0]) * r) / outLong, q[1] + ((next[1] - q[1]) * r) / outLong];
    put(from, a);
    for (let k = 0, of = Math.max(2, Math.round((r * 1.5) / STEP)); k < of; k++) {
      const t = k / of;
      line.push([0, 1].map((d) => (1 - t) ** 2 * a[d]! + 2 * t * (1 - t) * q[d]! + t * t * b[d]!) as unknown as Point);
    }
    from = b;
  }
  return line.map((at, i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const way = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return { at, way, out: [Math.sin(way) * side, -Math.cos(way) * side] };
  });
}

/** a smooth line through these */
function curve(points: Point[]): string {
  let d = '';
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    d += `Q${xy(a)} ${xy([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])}`;
  }
  return `${d}L${xy(points.at(-1)!)}`;
}
/** A piece of wood along these, as thick at each as `thick` says: its outline, closed. */
function wood(points: Point[], thick: (i: number) => number): string {
  const [left, right]: [Point[], Point[]] = [[], []];
  points.forEach(([x, y], i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ox, oy] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
    const h = thick(i) / 2;
    left.push([x + ox * h, y + oy * h]);
    right.unshift([x - ox * h, y - oy * h]);
  });
  return `M${xy(left[0]!)}${curve(left)}L${xy(right[0]!)}${curve(right)}Z`;
}

export interface Tree {
  /** the wood lying lowest first; its shade, its bark's furrows and the light along it */
  shade: string;
  twigs: string;
  limbs: string;
  furrows: string;
  light: string;
  /** leaves in the album's one colour, and in its other, and the rib down each */
  one: string;
  two: string;
  ribs: string;
}
const bare = (): Tree => ({ shade: '', twigs: '', limbs: '', furrows: '', light: '', one: '', two: '', ribs: '' });

/** a leaf from its stalk's foot: broad near the middle, drawn out to a point */
function leaf(tree: Tree, at: Point, way: number, long: number, two: boolean): void {
  const [c, s] = [Math.cos(way), Math.sin(way)];
  const to = (x: number, y: number): string => xy([at[0] + (x * c - y * s) * long, at[1] + (x * s + y * c) * long]);
  tree[two ? 'two' : 'one'] += `M${to(0, 0)}C${to(0.2, -0.34)} ${to(0.62, -0.36)} ${to(1, 0.04)}C${to(0.66, 0.3)} ${to(0.24, 0.32)} ${to(0, 0)}Z`;
  tree.ribs += `M${to(0.06, 0)}Q${to(0.5, -0.05)} ${to(0.88, 0.02)}`;
}

/** how far out (of the player) and in (over it) what grows from a limb may reach */
interface Room {
  out: number;
  in: number;
}
/** One limb along an edge, `thick` at its root and `thin` at its tip, and all that grows from it. */
function limb(tree: Tree, edge: Spot[], roll: () => number, { thick, thin, room }: { thick: number; thin: number; room: Room }): void {
  if (edge.length < 6) return;
  const [sway, small, knots] = [wander(roll, 58), wander(roll, 21), wander(roll, 30)];
  const last = edge.length - 1;
  const wide = (i: number) => {
    // (it spreads where it's rooted, and no branch is as round as a pipe)
    const root = 1 + 0.55 * Math.max(0, 1 - (i * STEP) / 46) ** 2;
    return (thick + (thin - thick) * (i / last) ** 0.75) * root * (1 + 0.16 * knots(i * STEP)) * (i > last - 4 ? (last - i) / 4 : 1);
  };
  const place = (i: number, off: number): Point => {
    const { at, out } = edge[i]!;
    return [at[0] + out[0] * off, at[1] + out[1] * off];
  };
  const bend = edge.map((_, i) => 2.4 * sway(i * STEP) + 0.9 * small(i * STEP));
  const spine = edge.map((_, i) => place(i, bend[i]!));

  // a younger one winding round it, over and under
  const turns = 34 + roll() * 10;
  const young = edge.map((_, i) => place(i, bend[i]! + Math.sin((i * STEP) / turns + 1) * (wide(i) * 0.5 + 2.2)));
  const slim = (i: number) => Math.max(0, (1.5 + 0.24 * wide(i)) * (i > last - 6 ? (last - i) / 6 : 1));
  tree.limbs += wood(young, slim);
  tree.limbs += wood(spine, wide);
  tree.shade += wood(spine, (i) => wide(i) + 1.5);
  // (where it comes over)
  for (let i = 0, from = -1; i <= last; i++) {
    const over = Math.cos((i * STEP) / turns + 1) > 0.1 && i < last;
    if (over && from < 0) from = i;
    else if (!over && from >= 0) {
      if (i - from > 2) {
        const at = from;
        const piece = young.slice(from, i);
        tree.furrows += wood(piece, (k) => slim(at + k) + 1.1);
        tree.light += wood(piece, (k) => slim(at + k) * 0.55);
      }
      from = -1;
    }
  }
  // the bark: furrows that follow it, broken off, and its lit side
  for (const [off, every] of [[-0.24, 8], [0.06, 10], [0.3, 7]] as const)
    for (let i = 1 + Math.floor(roll() * 3); i < last - 6; ) {
      const long = Math.min(3 + Math.floor(roll() * every), last - 3 - i);
      const w = wide(i);
      if (w > 3 && long > 2) tree.furrows += wood(Array.from({ length: long }, (_, k) => place(i + k, bend[i + k]! + off * wide(i + k))), (k) => 0.3 + 0.13 * w * Math.sin((Math.PI * k) / (long - 1)));
      i += long + 1 + Math.floor(roll() * 4);
    }
  tree.light += wood(edge.map((_, i) => place(i, bend[i]! + wide(i) * 0.36)), (i) => wide(i) * 0.13);

  /** a twig from the limb: bent, thinning, a leaf at its tip and some along it */
  const twig = (i: number, outward: boolean) => {
    const { way, out } = edge[i]!;
    const side = outward ? 1 : -1;
    const far = (outward ? room.out : room.in) * (0.75 + 0.25 * roll());
    const long = far * (1.5 + 1.3 * roll());
    const from = spine[i]!;
    const [fx, fy] = [Math.cos(way), Math.sin(way)];
    // (up the limb's own way first, then away from it, and level again before it has gone too far)
    const points = Array.from({ length: 5 }, (_, k): Point => {
      const t = k / 4;
      const off = far * 0.7 * Math.sin((t * Math.PI) / 2) ** 1.4 * side;
      return [from[0] + fx * long * t + out[0] * off, from[1] + fy * long * t + out[1] * off];
    });
    const base = Math.min(3.6, 1.3 + wide(i) * 0.24);
    tree.twigs += wood(points, (k) => base * (1 - k / 5) + 0.5);
    const leaves = 2 + Math.floor(roll() * 2);
    for (let k = 0; k < leaves; k++) {
      const at = points[4 - Math.min(3, k)]!;
      const lean = k === 0 ? (roll() - 0.5) * 0.5 : (k % 2 ? 1 : -1) * (0.55 + 0.45 * roll());
      leaf(tree, at, way + lean, Math.min(far * 0.95, 7.5 + roll() * 5.5), roll() < 0.38);
    }
  };
  // (few and far between: it’s a frame for the player, not a hedge)
  for (let i = 7 + Math.floor(roll() * 5), k = 0; i < last - 6; i += 10 + Math.floor(roll() * 9), k++) twig(i, k % 4 !== 2);
  // and at its very tip
  const tip = edge[last]!;
  for (const [back, lean] of [[0, 0.1], [1, -0.75], [2, 0.7]] as const) leaf(tree, spine[last - back]!, tip.way + lean, 8 + roll() * 3, back === 2);
}

/** What grows round a panel or a bar this large, in its own px from its top left corner; null where there's no room for any. */
export function treeRound(what: Round, wide: number, high: number, round = 18): Tree | null {
  if (wide < 160 || high < 40) return null;
  const tree = bare();
  if (what === 'bar') {
    // (up out of the window’s foot, under the panel to the far end, and a little way down it)
    limb(tree, along([[wide - 2, high + 20], [wide - 2, 0], [2, 0], [2, high * 0.7]], round, -1), dice(41), { thick: 8, thin: 2.6, room: { out: 13, in: 6 } });
    return tree;
  }
  limb(tree, along([[wide, high + 4], [wide, 0], [wide * 0.7, 0]], round, -1), dice(7), { thick: 9, thin: 2.4, room: { out: 10, in: 9 } });
  limb(tree, along([[0, high + 4], [0, 0], [wide * 0.36, 0]], round, 1), dice(23), { thick: 10, thin: 2.4, room: { out: 13, in: 8 } });
  return tree;
}

/** …as the inside of an <svg>. What each is coloured is the style sheet's. */
export const drawn = (t: Tree): string =>
  `<path class="shade" transform="translate(1.5 2.5)" d="${t.shade}"/><path class="limbs" d="${t.twigs}"/><path class="limbs" d="${t.limbs}"/><path class="furrows" d="${t.furrows}"/><path class="light" d="${t.light}"/><path class="one" d="${t.one}"/><path class="two" d="${t.two}"/><path class="ribs" d="${t.ribs}"/>`;
