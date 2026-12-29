import { describe as inWords, freezes, startFreezes } from '../src/lib/freezes';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const frame = (startTime: number, duration: number) => ({ startTime, duration, styleAndLayoutStart: startTime + duration - 40, scripts: [] });

it('says who was busy, by file and function, and nothing of what was opened', () => {
  const text = inWords({
    startTime: 1000,
    duration: 400,
    styleAndLayoutStart: 1300,
    scripts: [
      { duration: 5, sourceURL: 'https://x/small.js' },
      { duration: 60, sourceURL: 'https://xpui.app.spotify.com/extensions/nibify.js?x=1', sourceFunctionName: 'look', sourceCharPosition: 12, invokerType: 'user-callback' },
      { duration: 220, sourceURL: 'https://xpui.app.spotify.com/xpui.js#/playlist/37i9', sourceCharPosition: -1, invokerType: 'event-listener', forcedStyleAndLayoutDuration: 90 },
    ],
  });
  expect(text).toBe('400 ms: styling and drawing 100, xpui.js (event-listener) 220 ms, 90 of it layout + nibify.js look@12 (user-callback) 60 ms');
});

it('is put down to what came last before it, and only the long ones are kept of the rest', () => {
  let give: (l: { getEntries: () => unknown[] }) => void = () => {};
  class Watcher {
    static supportedEntryTypes = ['long-animation-frame'];
    constructor(f: typeof give) {
      give = f;
    }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('PerformanceObserver', Watcher);
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
  const spotify = createFakeSpotify();
  const stop = startFreezes(spotify);
  expect(freezes()).toBe('(none yet)');
  spotify.play([fakeTrack('a')], null, 0);
  give({ getEntries: () => [frame(1010, 80)] });
  const right = new MouseEvent('contextmenu', { bubbles: true });
  Object.defineProperty(right, 'timeStamp', { value: 1200 });
  document.body.dispatchEvent(right);
  // (begun before the press it held up)
  give({ getEntries: () => [frame(1150, 300), frame(9000, 80), frame(9000, 700), ...[110, 120, 130, 140].map((d) => frame(9000, d))] });
  const lines = freezes().split('\n').map((l) => l.trim().replace(/ ms:.*/, ''));
  expect(lines).toEqual(['after right-click, 300', 'after song change, 80', 'after nothing pressed, 700', 'after nothing pressed, 120', 'after nothing pressed, 130', 'after nothing pressed, 140']);
  stop();
  now.mockRestore();
  vi.unstubAllGlobals();
});

it('does nothing in a Spotify whose browser keeps none', () => {
  vi.stubGlobal('PerformanceObserver', undefined);
  expect(() => startFreezes(createFakeSpotify())()).not.toThrow();
  vi.unstubAllGlobals();
});
