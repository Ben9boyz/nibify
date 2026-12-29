import { addedWhen, clock, lengthOf, short, outOn } from '../src/lib/format';

it('clock', () => {
  expect(clock(187000)).toBe('3:07');
  expect(clock(0)).toBe('0:00');
  expect(clock(-5)).toBe('0:00');
});

describe("a playlist song's Date added, as Spotify says it", () => {
  const now = Date.UTC(2026, 11, 11, 12);
  it.each([
    [now - 20_000, 'just now'],
    [now - 5 * 60_000, '5 minutes ago'],
    [now - 60 * 60_000, '1 hour ago'],
    [now - 3 * 86_400_000, '3 days ago'],
    [now - 15 * 86_400_000, '2 weeks ago'],
    [Date.UTC(2024, 2, 4, 12), 'Mar 4, 2024'],
  ])('%i → %s', (at, said) => {
    expect(addedWhen(at, now)).toBe(said);
  });
});

describe("a record's length", () => {
  it.each([
    [42 * 60_000 + 10_000, '42:10'],
    [59 * 60_000 + 59_000, '59:59'],
    [60 * 60_000, '1 h'],
    [90 * 60_000, '1 h 30 min'],
    [119 * 60_000 + 50_000, '2 h'],
    [28 * 3_600_000 + 5 * 60_000, '28 h 5 min'],
  ])('%i → %s', (ms, said) => {
    expect(lengthOf(ms)).toBe(said);
  });
});

it("a very long name in a sentence is cut at a word, its bracket first; a short one is left as it is", () => {
  expect(short('Halogen (Live)')).toBe('Halogen (Live)');
  expect(short('A Room with No Corners (Remastered 2017, Live at the Royal Albert Hall)')).toBe('A Room with No Corners');
  expect(short('Concerto for Two Violins, Strings and Continuo in D Minor, BWV 1043: II. Largo')).toBe('Concerto for Two Violins, Strings and Continuo…');
  expect(short("(I Don't Believe) " + 'a word or two and '.repeat(4))).toMatch(/^\(I Don't Believe\) a word.*…$/);
  expect(short('x'.repeat(80))).toBe(`${'x'.repeat(48)}…`);
});

it('says when an album came out, as much of it as is known', () => {
  expect(['2021', '2021-03', '2021-03-04'].map(outOn)).toEqual(['2021', 'Mar 2021', 'Mar 4, 2021']);
});
