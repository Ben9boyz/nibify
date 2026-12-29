// One clock for all that looks in now and then (lib/beat.ts): the computer is woken once for them all.
import { every } from '../src/lib/beat';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('each is called at its own pace, however they were started', () => {
  const calls = { a: 0, b: 0, c: 0 };
  const stops = [every(() => calls.a++, 250)];
  vi.advanceTimersByTime(130);
  stops.push(every(() => calls.b++, 500));
  vi.advanceTimersByTime(90);
  stops.push(every(() => calls.c++, 2000));
  vi.advanceTimersByTime(8000);
  expect(calls.a).toBeGreaterThanOrEqual(32);
  expect(calls.a).toBeLessThanOrEqual(33);
  expect(calls.b).toBe(16);
  expect(calls.c).toBe(4);
  stops.forEach((s) => s());
  vi.advanceTimersByTime(3000);
  expect(calls.b).toBe(16);
  expect(vi.getTimerCount()).toBe(0);
});

it('wakes once for all of them', () => {
  const at = new Set<number>();
  let calls = 0;
  const see = () => (calls++, at.add(performance.now()));
  const stops = Array.from({ length: 10 }, (_, i) => {
    vi.advanceTimersByTime(37);
    return every(see, i % 2 ? 500 : 1000);
  });
  at.clear();
  calls = 0;
  vi.advanceTimersByTime(4000);
  expect(calls).toBe(60);
  expect(at.size).toBe(8);
  expect(vi.getTimerCount()).toBe(1);
  stops.forEach((s) => s());
});

it("one that fails, stops itself or starts another doesn't hold up the rest", () => {
  const said = vi.spyOn(console, 'error').mockImplementation(() => {});
  let after = 0;
  let once = 0;
  let late = 0;
  let stopLate = () => {};
  const bad = every(() => {
    throw new Error('no');
  }, 500);
  const stop = every(() => {
    once++;
    stop();
    stopLate = every(() => late++, 500);
  }, 500);
  const good = every(() => after++, 500);
  vi.advanceTimersByTime(2000);
  expect([after, once, late]).toEqual([4, 1, 3]);
  expect(said).toHaveBeenCalled();
  bad();
  good();
  stopLate();
  expect(vi.getTimerCount()).toBe(0);
  said.mockRestore();
});

it('after a sleep, each is called once, not for every time it missed', () => {
  let n = 0;
  const stop = every(() => n++, 500);
  vi.advanceTimersByTime(500);
  n = 0;
  vi.setSystemTime(Date.now() + 3_600_000);
  vi.advanceTimersByTime(500);
  expect(n).toBe(1);
  stop();
});

it('nothing in nibify that looks in often keeps a clock of its own', () => {
  const files = readdirSync(join(__dirname, '../src'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|svelte)$/.test(f));
  const own = files.filter((f) => /setInterval\(/.test(readFileSync(join(__dirname, '../src', f), 'utf8').replace(/^\s*\/\/.*$/gm, '')));
  // (the Lag report's, only while it's recording; the library's look at Spotify's list, every half a minute)
  expect(own.map((f) => f.replace(/\\/g, '/')).sort()).toEqual(['lib/lag.ts', 'parts/LibraryView.svelte']);
});
