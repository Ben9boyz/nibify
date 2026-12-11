// An in-memory Spotify for tests: a player with a context, a volume, and a page history.
// It follows Spotify's habits where tests can see them (previous restarts a song after 3 s,
// the end of a context pauses unless repeat is on, next skips even on repeat-one).
import type { NowPlaying, Repeat, SpotifyAdapter, Track, Unsubscribe } from './adapter';

export interface FakeSpotify extends SpotifyAdapter {
  /** Starts playing `tracks` (the context `contextUri`) from `index`. */
  play(tracks: Track[], contextUri: string | null, index?: number): void;
  /** Every history entry, oldest first. */
  pages(): string[];
  /** How many times the Now Playing panel was asked for. */
  panelRequests(): number;
}

export function fakeTrack(name: string, albumUri = 'spotify:album:fake', ms = 180_000): Track {
  const id = name.toLowerCase().replace(/\W+/g, '-');
  return {
    uri: `spotify:track:${id}`,
    name,
    artists: [{ name: 'The Fakes', uri: 'spotify:artist:fakes' }],
    album: { name: 'Fake Album', uri: albumUri },
    durationMs: ms,
    coverUrl: null,
  };
}

const RESTART_AFTER_MS = 3_000;

export function createFakeSpotify(opts: { start?: string } = {}): FakeSpotify {
  let tracks: Track[] = [];
  let index = -1;
  const state: Omit<NowPlaying, 'track'> = {
    contextUri: null,
    positionMs: 0,
    paused: true,
    shuffle: false,
    repeat: 'off',
    volume: 0.5,
    muted: false,
  };
  const history = [opts.start ?? '/'];
  let panelRequests = 0;

  const listeners = { song: new Set<(n: NowPlaying) => void>(), playpause: new Set<(n: NowPlaying) => void>(), nav: new Set<(p: string) => void>() };
  const on = <T>(set: Set<T>, cb: T): Unsubscribe => {
    set.add(cb);
    return () => set.delete(cb);
  };

  const nowPlaying = (): NowPlaying => ({ ...state, track: tracks[index] ?? null });
  const emit = (set: Set<(n: NowPlaying) => void>) => set.forEach((cb) => cb(nowPlaying()));
  const go = (to: number) => {
    index = to;
    state.positionMs = 0;
    emit(listeners.song);
  };
  const setPaused = (paused: boolean) => {
    if (state.paused === paused) return;
    state.paused = paused;
    emit(listeners.playpause);
  };
  const visit = (path: string, replace: boolean) => {
    if (replace) history[history.length - 1] = path;
    else history.push(path);
    listeners.nav.forEach((cb) => cb(path));
  };

  return {
    play(list, contextUri, from = 0) {
      tracks = list;
      state.contextUri = contextUri;
      go(from);
      setPaused(false);
    },
    pages: () => [...history],
    panelRequests: () => panelRequests,

    nowPlaying,
    onSongChange: (cb) => on(listeners.song, cb),
    onPlayPause: (cb) => on(listeners.playpause, cb),

    togglePlay: () => setPaused(!state.paused),
    next() {
      if (!tracks.length) return;
      // Pressing next skips even on repeat-one; Spotify then repeats the whole context.
      if (state.repeat === 'track') state.repeat = 'context';
      if (index < tracks.length - 1) return go(index + 1);
      if (state.repeat === 'context') return go(0);
      state.positionMs = 0;
      setPaused(true);
    },
    previous() {
      if (!tracks.length) return;
      if (state.positionMs > RESTART_AFTER_MS || index === 0) return go(index);
      go(index - 1);
    },
    seek(ms) {
      const length = tracks[index]?.durationMs ?? 0;
      state.positionMs = Math.min(Math.max(0, ms), length);
    },
    setShuffle(on: boolean) {
      state.shuffle = on;
    },
    setRepeat(mode: Repeat) {
      state.repeat = mode;
    },
    setVolume(volume) {
      state.volume = Math.min(Math.max(0, volume), 1);
    },
    toggleMute() {
      state.muted = !state.muted;
    },

    location: () => history[history.length - 1]!,
    navigate: (path) => visit(path, false),
    replace: (path) => visit(path, true),
    onNavigate: (cb) => on(listeners.nav, cb),

    showNowPlayingPanel() {
      panelRequests++;
    },
  };
}
