// Which songs have a Canvas is remembered when Spotify is closed (src/lib/canvases.ts).
import type { Track } from '../src/spotify/adapter';

const song = (id: string, hasCanvas?: true) => ({ uri: `spotify:track:${id}`, hasCanvas }) as Track;

it('remembers which songs have a Canvas, from one start to the next', async () => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.resetModules();
  const one = await import('../src/lib/canvases');
  expect(one.hasCanvas(song('a'))).toBeUndefined();
  one.noteCanvas('spotify:track:a', true);
  one.noteCanvas('spotify:track:b', false);
  one.noteCanvas('spotify:local:x', false);
  vi.advanceTimersByTime(3000);
  expect(localStorage.getItem('nibify:canvases')).toBe('+a -b');
  vi.resetModules();
  const two = await import('../src/lib/canvases');
  expect(two.hasCanvas(song('a'))).toBe(true);
  expect(two.hasCanvas(song('b'))).toBe(false);
  expect(two.hasCanvas(song('c'))).toBeUndefined();
  // (what Spotify says itself goes first; but for one that didn't come the last time, it may not now)
  expect(two.hasCanvas(song('c', true))).toBe(true);
  expect(two.hasCanvas(song('b', true))).toBeUndefined();
  // (its music video is on: none shows)
  expect(two.hasCanvas({ ...song('a', true), isVideo: true })).toBe(false);
  vi.useRealTimers();
});

it('starts afresh from something broken', async () => {
  localStorage.setItem('nibify:canvases', '{"no": 1} +ok ???');
  vi.resetModules();
  const { hasCanvas } = await import('../src/lib/canvases');
  expect(hasCanvas(song('ok'))).toBe(true);
  expect(hasCanvas(song('no'))).toBeUndefined();
});
