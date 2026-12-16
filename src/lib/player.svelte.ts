// What's playing, kept live for the sidebar: refreshed on Spotify's song and play/pause events, and on a
// light tick so the elapsed time moves.
import type { NowPlaying, SpotifyAdapter } from '../spotify/adapter';
import { timed } from './lag';

export interface Player {
  readonly now: NowPlaying;
  /** Reads Spotify again (after a control, say). */
  refresh(): void;
  stop(): void;
}

export function createPlayer(spotify: SpotifyAdapter, tickMs = 500): Player {
  let now = $state.raw(spotify.nowPlaying());
  const refresh = () => {
    now = spotify.nowPlaying();
  };
  const offSong = spotify.onSongChange(refresh);
  const offPause = spotify.onPlayPause(refresh);
  const timer = setInterval(timed('player: reading', refresh), tickMs);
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
