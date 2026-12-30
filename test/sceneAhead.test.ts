// The next album's scene, painted before it plays (src/lib/room.svelte.ts sceneAhead): there with its colours.
import { flushSync } from 'svelte';
import type { Look } from '../src/lib/coverColours';
import { sceneAhead, startRoom } from '../src/lib/room.svelte';
import { setCoverMoves, setLook } from '../src/lib/settings.svelte';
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

it('under a live background an album’s still scene is a small one, and as large as the screen again when that stops; the stars always are', async () => {
  const wide = () => [...done.keys()].map((k) => JSON.parse(k) as [string, string, number, number, { one?: string } | null]).filter(([of, , , , aura]) => of === theme && aura).map((k) => k[2]);
  let theme = 'tide';
  const was = screen.width;
  Object.defineProperty(screen, 'width', { value: 2560, configurable: true });
  for (const [look, small] of [['tide', 1280], ['starlight', 2560]] as const) {
    theme = look;
    setLook(look);
    setCoverMoves(true);
    const spotify = createFakeSpotify();
    spotify.play([cover('Red')], null);
    const stop = startRoom(spotify, { colours: async () => RED });
    flushSync();
    await vi.waitFor(() => (flushSync(), expect(wide()).toEqual([small])));
    setCoverMoves(false);
    flushSync();
    await vi.waitFor(() => (flushSync(), expect(wide().at(-1)).toBe(2560)));
    stop();
  }
  setLook('album');
  Object.defineProperty(screen, 'width', { value: was, configurable: true });
});
