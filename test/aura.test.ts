import { expect, test } from 'vitest';
import { auraOf } from '../src/lib/aura';

const bright = ([r, g, b]: number[]) => r! * 0.299 + g! * 0.587 + b! * 0.114;

test("an album's light is as bright as the theme's own, whatever its colours", () => {
  for (const p of [['#0000ff', '#ff0000', '#111111'], ['#203a20', '#d6a84e', '#efe6d6'], ['#7b1fa2', '#00c2ff', '#ffffff']] as [string, string, string][]) {
    const { one, two, much } = auraOf(p)!;
    expect(much).toBeGreaterThan(0.4);
    for (const c of [one, two]) {
      expect(bright(c)).toBeCloseTo(1, 1);
      expect(Math.max(...c)).toBeLessThanOrEqual(2.41);
    }
  }
});
test('a black-and-white cover, or none, leaves the theme its own', () => {
  expect(auraOf(['#111111', '#808080', '#f4f4f4'])).toBeNull();
  expect(auraOf(null)).toBeNull();
});
test('one colour and greys: that colour for both', () => {
  const { one, two } = auraOf(['#222222', '#c03020', '#eeeeee'])!;
  expect(two).toEqual(one);
});
