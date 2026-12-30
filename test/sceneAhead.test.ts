// The next album's scene, painted before it plays (src/lib/room.svelte.ts sceneAhead): there with its colours.
import { flushSync } from 'svelte';
import type { Look } from '../src/lib/coverColours';
import { sceneAhead, startRoom } from '../src/lib/room.svelte';
import { setLook } from '../src/lib/settings.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const done = vi.hoisted(() => new Map<string, string>());
vi.mock('../src/lib/scenes', async (actual) => {
  const key = (...a: unknown[]) => JSON.stringify(a);
  return {
    ...(await actual<object>()),
    sceneReady: (...a: unknown[]) => done.get(key(...a)) ?? null,
    // (asked for, it takes its time, painted or not: what's ready is there at once)
    sceneOf: async (...a: unknown[]) => {
      await new Promise((go) => setTimeout(go, 100));
      if (!done.has(key(...a))) done.set(key(...a), `data:scene-${done.size}`);
      return done.get(key(...a))!;
    },
  };
});

const root = document.documentElement;
const RED: Look = { tone: null, palette: ['#401010', '#802010', '#aa2010'], lights: ['#ff3020', '#ff3020'] };
const cover = (uri: string) => ({ ...fakeTrack(uri), coverUrl: `cover:${uri}` });

it('a new album comes with its scene, all at once, when that was painted ahead', async () => {
  vi.useFakeTimers();
  const spotify = createFakeSpotify();
  setLook('jazz');
  const stop = startRoom(spotify, { colours: async (url) => (url === 'cover:Red' ? RED : { tone: null, palette: null }) });
  const settle = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    flushSync();
  };
  await settle(500);
  const plain = root.style.getPropertyValue('--nib-cover');
  const ahead = sceneAhead(RED);
  await settle(200);
  await ahead;
  // (nothing to see of it until the album plays)
  expect(root.style.getPropertyValue('--nib-cover')).toBe(plain);
  spotify.play([cover('Red')], null);
  for (let i = 0; i < 40 && !root.style.getPropertyValue('--nib-aura'); i++) await settle(1);
  expect(root.style.getPropertyValue('--nib-aura')).not.toBe('');
  expect(root.style.getPropertyValue('--nib-cover')).toContain('data:scene-');
  expect(root.style.getPropertyValue('--nib-cover')).not.toBe(plain);
  stop();
  setLook('album');
  vi.useRealTimers();
});
