// Which songs and albums are in the listener's library (Spotify's own ✓): asked for what's shown, kept as it changes
// anywhere in Spotify, and changed here by a press.
import type { SpotifyAdapter } from '../spotify/adapter';
import { say, tryTo } from './say';

/** what the library holds: no files of the listener's own, no episodes */
const KEPT = /^spotify:(track|album):/;
export const canKeep = (uri: string): boolean => KEPT.test(uri);
/** asked for this many at once */
const AT_ONCE = 200;
/** several changes in a row (a whole album's songs) are looked into once */
const SOON_MS = 250;

export interface InLibrary {
  has(uri: string): boolean;
  /** Spotify has said: until then there's nothing to show, nor to press */
  readonly known: boolean;
  toggle(uri: string, name: string): void;
}
/** For as long as the part it's made in is there. `uris`: the ones shown. */
export function inLibrary(spotify: SpotifyAdapter, uris: () => readonly string[]): InLibrary {
  let kept = $state.raw<ReadonlySet<string>>(new Set());
  let known = $state(false);
  /** counted up by every press, so an answer from before it isn't taken */
  let pressed = 0;
  let changes = $state(0);

  $effect(() => {
    void changes;
    const wanted = [...new Set(uris())].filter(canKeep);
    if (!wanted.length) return;
    let current = true;
    const was = pressed;
    const lots = Array.from({ length: Math.ceil(wanted.length / AT_ONCE) }, (_, i) => wanted.slice(i * AT_ONCE, (i + 1) * AT_ONCE));
    void (async () => {
      const now = new Set<string>();
      for (const lot of lots) {
        const there = await spotify.inLibrary(lot);
        if (!current || pressed !== was) return;
        lot.forEach((uri, i) => there[i] && now.add(uri));
      }
      kept = now;
      known = true;
    })().catch(() => {});
    return () => (current = false);
  });
  $effect(() => {
    let soon: ReturnType<typeof setTimeout> | undefined;
    const off = spotify.onLibraryChange(() => {
      clearTimeout(soon);
      soon = setTimeout(() => changes++, SOON_MS);
    });
    return () => (clearTimeout(soon), off());
  });

  const put = (uri: string, on: boolean) => {
    pressed++;
    const now = new Set(kept);
    if (on) now.add(uri);
    else now.delete(uri);
    kept = now;
  };
  return {
    has: (uri) => kept.has(uri),
    get known() {
      return known;
    },
    toggle(uri, name) {
      const on = !kept.has(uri);
      const song = uri.startsWith('spotify:track:');
      // (there at once; as it was if Spotify won't)
      put(uri, on);
      const done = spotify.setLiked(uri, on);
      done.catch(() => put(uri, !on));
      const where = song ? 'Liked Songs' : 'your library';
      void tryTo(`change ${where}`, done, () => say(on ? `${name} added to ${where}` : `${name} taken out of ${where}`));
    },
  };
}
