import { expect, test } from 'vitest';
import { auraOf, lightsFromPixels } from '../src/lib/aura';

const bright = ([r, g, b]: number[]) => r! * 0.299 + g! * 0.587 + b! * 0.114;
const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** a cover: this many dots of each */
const cover = (...parts: [string, number][]) => new Uint8ClampedArray(parts.flatMap(([h, n]) => Array.from({ length: n }, () => [...parse(h), 255]).flat()));

test("an album's light is as bright as the theme's own, whatever its colours", () => {
  for (const p of [['#0000ff', '#ff0000'], ['#203a20', '#d6a84e'], ['#7b1fa2', '#00c2ff']] as [string, string][]) {
    const { one, two } = auraOf(p)!;
    for (const c of [one, two]) {
      expect(bright(c)).toBeCloseTo(1, 1);
      expect(Math.max(...c)).toBeLessThanOrEqual(2.41);
    }
  }
});
test('no cover leaves the theme its own', () => {
  expect(auraOf(null)).toBeNull();
  expect(lightsFromPixels(new Uint8ClampedArray(16))).toBeNull();
});
test('the light is the colour seen on the cover, not the black and mud there is more of (Fear of the Dark)', () => {
  const [one, two] = lightsFromPixels(cover(['#070707', 260], ['#5e5b3d', 60], ['#1c4f86', 60], ['#3b8fd0', 110], ['#d8d820', 6]))!;
  const [r, g, b] = parse(one);
  expect(b).toBeGreaterThan(g!);
  expect(g).toBeGreaterThan(r!);
  // (a few yellow letters don't get half the light)
  expect(two).toBe(one);
});
test('two colours there is much of are the two lights, the one with most first', () => {
  const [one, two] = lightsFromPixels(cover(['#da5b15', 200], ['#d868b0', 150], ['#202020', 200]))!;
  expect(parse(one)[1]).toBeGreaterThan(parse(one)[2]!);
  expect(parse(two)[2]).toBeGreaterThan(parse(two)[1]!);
});
test('one colour and greys: that colour for both', () => {
  const [one, two] = lightsFromPixels(cover(['#222222', 200], ['#c03020', 100], ['#eeeeee', 200]))!;
  expect(two).toBe(one);
  expect(parse(one)[0]).toBeGreaterThan(200);
});
test('a black-and-white cover is lit in silver', () => {
  const [one] = lightsFromPixels(cover(['#111111', 200], ['#808080', 100], ['#f4f4f6', 200]))!;
  const c = parse(one);
  expect(Math.max(...c) - Math.min(...c)).toBeLessThan(10);
});
