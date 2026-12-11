// The one seam to Spotify. Nothing else in Nibify may touch `Spicetify.*` (spec #1, "One Spotify seam").
// Tests use the in-memory fake in ./fake.ts. Later tickets widen this (queue, likes, album tracks).

export type Repeat = 'off' | 'context' | 'track';

export interface Artist {
  name: string;
  uri: string;
}

export interface Track {
  uri: string;
  name: string;
  artists: Artist[];
  album: { name: string; uri: string };
  durationMs: number;
  coverUrl: string | null;
}

export interface NowPlaying {
  track: Track | null;
  contextUri: string | null;
  positionMs: number;
  paused: boolean;
  shuffle: boolean;
  repeat: Repeat;
  /** 0..1 */
  volume: number;
  muted: boolean;
}

export type Unsubscribe = () => void;

export interface SpotifyAdapter {
  // now playing
  nowPlaying(): NowPlaying;
  onSongChange(cb: (now: NowPlaying) => void): Unsubscribe;
  onPlayPause(cb: (now: NowPlaying) => void): Unsubscribe;
  // controls
  togglePlay(): void;
  next(): void;
  previous(): void;
  seek(ms: number): void;
  setShuffle(on: boolean): void;
  setRepeat(mode: Repeat): void;
  setVolume(volume: number): void;
  toggleMute(): void;
  // navigation inside Spotify
  location(): string;
  navigate(path: string): void;
  /** Like navigate, but replaces the current history entry (no back step). */
  replace(path: string): void;
  onNavigate(cb: (path: string) => void): Unsubscribe;
  // the right panel, where the Nibify sidebar lives
  /** Opens Spotify's Now Playing panel (the right panel). */
  showNowPlayingPanel(): void;
}
