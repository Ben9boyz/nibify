// What's playing, kept live for the sidebar: refreshed on Spotify's song and play/pause events, and on a
// light tick so the elapsed time moves. Spotify gives a new song object each time it's read; the one in hand is kept
// while the song is the same, and all of it while nothing moved (paused), so nothing is drawn again for no reason. The
// tick rests while the window is hidden.
import type { NowPlaying, SpotifyAdapter, Track } from '../spotify/adapter';
import { timed } from './lag';

export interface Player {
  readonly now: NowPlaying;
  /** Reads Spotify again (after a control, say). */
  refresh(): void;
  stop(): void;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** `next`, with what's the same in it as before kept as it was */
export function settled(before: NowPlaying, next: NowPlaying): NowPlaying {
  const track: Track | null = same(before.track, next.track) ? before.track : next.track;
  const now = { ...next, track };
  return (Object.keys(now) as (keyof NowPlaying)[]).every((k) => now[k] === before[k]) ? before : now;
}

export function createPlayer(spotify: SpotifyAdapter, tickMs = 500): Player {
  let now = $state.raw(spotify.nowPlaying());
  const refresh = () => {
    now = settled(now, spotify.nowPlaying());
  };
  const offSong = spotify.onSongChange(refresh);
  const offPause = spotify.onPlayPause(refresh);
  const timer = setInterval(timed('player: reading', () => document.hidden || refresh()), tickMs);
  return {
    get now() {
      return now;
    },
    refresh,
    stop() {
      offSong();
      offPause();
      clearInterval(timer);
    },
  };
}
