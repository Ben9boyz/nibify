// The real adapter: the only file in Nibify that touches `Spicetify.*`.
import type { NowPlaying, Repeat, SpotifyAdapter, Track } from './adapter';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const Spicetify: any;

const REPEATS: Repeat[] = ['off', 'context', 'track'];

/** True once the parts of Spicetify the adapter needs have loaded. */
export function spicetifyReady(): boolean {
  const s = (globalThis as any).Spicetify;
  return !!(s?.Player?.addEventListener && s.Platform?.History);
}

/** Spotify hands covers over as `spotify:image:<id>`; images and canvases need the https form. */
export function coverHttps(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const id = /^spotify:image:([0-9a-f]+)$/i.exec(uri)?.[1];
  return id ? `https://i.scdn.co/image/${id}` : uri;
}

function toTrack(item: any): Track | null {
  if (!item?.uri) return null;
  const meta = item.metadata ?? {};
  return {
    uri: item.uri,
    name: item.name ?? meta.title ?? '',
    artists: (item.artists ?? []).map((a: any) => ({ name: a.name, uri: a.uri })),
    album: { name: item.album?.name ?? meta.album_title ?? '', uri: item.album?.uri ?? meta.album_uri ?? '' },
    durationMs: item.duration?.milliseconds ?? Number(meta.duration ?? 0),
    coverUrl: coverHttps(meta.image_xlarge_url ?? meta.image_large_url ?? meta.image_url ?? item.album?.images?.[0]?.url),
  };
}

// isPlaying() and friends throw until the player has its first state.
function safe<T>(read: () => T, fallback: T): T {
  try {
    return read() ?? fallback;
  } catch {
    return fallback;
  }
}

export function createSpicetifyAdapter(): SpotifyAdapter {
  const Player = Spicetify.Player;
  const History = Spicetify.Platform.History;

  const nowPlaying = (): NowPlaying => ({
    track: toTrack(Player.data?.item),
    contextUri: Player.data?.context?.uri ?? null,
    positionMs: safe(() => Player.getProgress(), 0),
    paused: !safe(() => Player.isPlaying(), false),
    shuffle: safe(() => Player.getShuffle(), false),
    repeat: REPEATS[safe(() => Player.getRepeat(), 0)] ?? 'off',
    volume: safe(() => Player.getVolume(), 0),
    muted: safe(() => Player.getMute(), false),
  });

  const listen = (event: string) => (cb: (now: NowPlaying) => void) => {
    const handler = () => cb(nowPlaying());
    Player.addEventListener(event, handler);
    return () => Player.removeEventListener(event, handler);
  };

  return {
    nowPlaying,
    onSongChange: listen('songchange'),
    onPlayPause: listen('onplaypause'),

    togglePlay: () => Player.togglePlay(),
    next: () => Player.next(),
    previous: () => Player.back(),
    seek: (ms) => Player.seek(ms),
    setShuffle: (on) => Player.setShuffle(on),
    setRepeat: (mode) => Player.setRepeat(REPEATS.indexOf(mode)),
    setVolume: (v) => Player.setVolume(Math.min(Math.max(0, v), 1)),
    toggleMute: () => Player.toggleMute(),

    location: () => History.location?.pathname ?? '/',
    navigate: (path) => History.push(path),
    replace: (path) => History.replace(path),
    onNavigate(cb) {
      // History.listen hands over a location (or, in some versions, { location }).
      return History.listen((arg: any) => {
        const path = (arg?.location ?? arg)?.pathname;
        if (typeof path === 'string') cb(path);
      });
    },

    showNowPlayingPanel() {
      // Spotify's own panel API, where this Spotify has it; otherwise the bottom bar's Now Playing toggle
      // (hidden by the theme, still clickable). Only called while the panel is closed, so a toggle opens it.
      const api = Spicetify.Platform?.PanelAPI;
      const ids = Spicetify._reservedPanelIds;
      const id = ids?.NowPlayingView ?? ids?.NowPlaying;
      if (typeof api?.openPanel === 'function' && id !== undefined) {
        try {
          api.openPanel(id);
          return;
        } catch {
          // fall through to the button
        }
      }
      document.querySelector<HTMLButtonElement>('button[data-testid="control-button-npv"]')?.click();
    },
  };
}
