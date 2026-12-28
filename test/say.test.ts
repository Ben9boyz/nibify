// What's said when Spotify doesn't do what a button asked (src/lib/say.ts).
import { refused, say, tryTo } from '../src/lib/say';

const lines = () => [...document.querySelectorAll('.nib-say')].map((e) => e.textContent);
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.runAllTimers();
  vi.useRealTimers();
});

it('says so once, for a while, and goes on only when it worked', async () => {
  const then = vi.fn();
  await tryTo('play that song', Promise.resolve(), then);
  expect(then).toHaveBeenCalledTimes(1);
  expect(lines()).toEqual([]);
  await tryTo('play that song', Promise.reject(new Error('404')), then);
  await tryTo('change Liked Songs', Promise.reject(new Error('500')), then);
  expect(then).toHaveBeenCalledTimes(1);
  expect(lines()).toEqual(["Couldn't change Liked Songs. Try again in a moment."]);
  expect(refused.map((r) => r.why)).toEqual(['404', '500']);
  vi.advanceTimersByTime(5000);
  expect(lines()).toEqual([]);
});

it('one said as the last is leaving stays its full time', () => {
  say('one');
  vi.advanceTimersByTime(4300);
  say('two');
  vi.advanceTimersByTime(1000);
  expect(lines()).toEqual(['two']);
});
