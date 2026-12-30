// ▶ on a playlist in the grid plays it shuffled, as Spotify's own does; on an album, as Shuffle stands (the owner's ask).
// Spotify has the one Shuffle for everything: turned on for a playlist it would stay on, and the next album would be
// shuffled too. So it's only lent to the playlist: as it was again once something else plays, or is about to. Pressed by you
// meanwhile, it's yours, and is left alone. (Kept over a restart: the playlist is, and so is Spotify's Shuffle.)
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { every } from './beat';
import { timed } from './lag';

const KEY = 'nibify:shuffle-lent';
const LOOK_MS = 500;
/** the playlist is there by now, or it was refused (a lock), or never came */
const COMING_MS = 10_000;

let lent: { uri: string; at: number; there: boolean; other: number } | null = null;

function keep(to: typeof lent): void {
  lent = to;
  try {
    if (to) localStorage.setItem(KEY, to.uri);
    else localStorage.removeItem(KEY);
  } catch {
    // (no storage: known till Spotify closes)
  }
}

/** Shuffle was pressed: it's no longer nibify's to turn off */
export const shuffleIsYours = (): void => void (lent && keep(null));

/** Plays a playlist shuffled, Shuffle being lent to it if it was off. */
export function playMixed(spotify: SpotifyAdapter, uri: string): Promise<void> {
  if (lent || !spotify.nowPlaying().shuffle) keep({ uri, at: Date.now(), there: false, other: 0 });
  return spotify.playShuffled(uri);
}

/** Before something else is played: off again, if it was only lent. */
export async function shuffleBack(spotify: SpotifyAdapter, next?: string): Promise<void> {
  if (!lent || lent.uri === next) return;
  keep(null);
  if (spotify.nowPlaying().shuffle) await spotify.setShuffle(false).catch(() => {});
}

/** what else can be played from: not a song's music video, whose context is the song, nor Spotify's radio */
const ANOTHER = /^spotify:(album|playlist|artist|show|user|collection)\b/;

export function startLentShuffle(spotify: SpotifyAdapter): Unsubscribe {
  try {
    const uri = localStorage.getItem(KEY);
    if (uri) lent = { uri, at: 0, there: true, other: 0 };
  } catch {
    // (no storage)
  }
  const look = () => {
    if (!lent) return;
    const { shuffle, contextUri, cant } = spotify.nowPlaying();
    const late = Date.now() - lent.at > COMING_MS;
    if (contextUri === lent.uri) {
      lent.there = true;
      lent.other = 0;
      // (turned off some other way, Spotify's own shortcut or Continue. Not while it starts: Spotify can turn it off itself then)
      if (!shuffle && late) keep(null);
      return;
    }
    // (between two songs there may be nothing, or for a moment something else; and on Spotify's radio it can't be turned)
    if (!ANOTHER.test(contextUri ?? '') || cant?.shuffle || (!lent.there && !late) || ++lent.other < 2) return;
    void shuffleBack(spotify);
  };
  // (Spotify's own button in the bar: playerMode.svelte.ts marks it)
  const onClick = (e: MouseEvent) => e.isTrusted !== false && e.target instanceof Element && e.target.closest('[data-nib-shuffle]') && shuffleIsYours();
  document.addEventListener('click', onClick, true);
  // (started anywhere in Spotify: off before it plays, or an album's first song would be any of them)
  const free = spotify.guardPlays(({ contextUri }) => !lent || contextUri === lent.uri || !ANOTHER.test(contextUri ?? '') || (() => shuffleBack(spotify, contextUri!)));
  const off = every(timed('lent shuffle', look), LOOK_MS, { unseen: true });
  return () => {
    off();
    free();
    document.removeEventListener('click', onClick, true);
    lent = null;
  };
}
