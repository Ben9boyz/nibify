// The room on the page: nibify-old's lib/light.svelte.ts (startClockLight, startGlow, startGround), in one, on
// nibify.css's --nib-* tokens. The rules are in light.ts (the clock, the record's glow) and ground.ts (the room a
// cover gives).
//  - the clock lights the room (--nib-bg, --nib-glow from --nib-gx --nib-gy), looked at again every few minutes and
//    when Spotify comes back to the front
//  - the record's glow (--nib-amb) takes the playing cover's main colour, warm brass with nothing playing
//  - the room's ground, surfaces, text and accent take the playing cover's colours, unless Tune the room says it
//    follows the clock. Between songs the last room holds for a moment, so it never flashes
//  - Tune the room can also hold the room light or dark (nibify's own): the cover's colours, at that lightness
import { coverColours, type Look } from './coverColours';
import { groundFor, type CoverTone, type Ground } from './ground';
import { glowFor, hourNow, lightAt } from './light';
import type { Palette } from './palette';
import type { SpotifyAdapter } from '../spotify/adapter';
import { settings as roomSettings, type RoomScheme } from './settings.svelte';

export { loadSettings, settings as roomSettings, setRoomFollows, setRoomScheme } from './settings.svelte';
export type { RoomFollows, RoomScheme } from './settings.svelte';

/** groundFor's line between a light cover and a dark one */
const LIGHT_COVER = 0.6;
/** the room with no cover when it's held light: nibify's cream, brass for its accent */
const CREAM: CoverTone = { main: '#efe6d6', accent: '#d6a84e', light: 0.85 };

/** below this chroma (0–1) a colour reads as grey */
const GREYISH = 0.12;
const chroma = (h: string): number => {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (Math.max(...v) - Math.min(...v)) / 255;
};

/** The room for a cover's tone (null: no cover, or following the clock) and the light/dark setting. Null: the
 *  clock's room, which is dark. Held light or dark, the cover keeps its colours and only its lightness is set. */
export function roomFor(tone: CoverTone | null, scheme: RoomScheme): Ground | null {
  if (scheme === 'auto') return groundFor(tone);
  if (!tone) return scheme === 'light' ? groundFor(CREAM) : null;
  const light = scheme === 'light' ? Math.max(tone.light, LIGHT_COVER) : Math.min(tone.light, LIGHT_COVER - 0.01);
  // a mostly black (or white, or grey) cover would give every held room the same grey: its tint comes from its
  // liveliest colour instead, so each album still colours the room
  const main = chroma(tone.main) < GREYISH && chroma(tone.accent) >= GREYISH ? tone.accent : tone.main;
  return groundFor({ ...tone, main, light });
}

const EVERY_MS = 5 * 60_000;
/** how long the last record's room stays when Spotify reports no cover (it does, for a moment, between songs) */
const HOLD_MS = 1500;
/** how often the cover is read again */
const TICK_MS = 700;

/** each of the room's colours, and the nibify.css token it goes to */
const TOKENS: [Exclude<keyof Ground, 'scheme'>, string][] = [
  ['ground', '--nib-room'],
  ['surface', '--nib-panel'],
  ['raised', '--nib-raised'],
  ['ink', '--nib-ink'],
  ['muted', '--nib-muted'],
  ['accent', '--nib-brass'],
  ['onAccent', '--nib-on-brass'],
  ['danger', '--nib-danger'],
  ['strong', '--nib-cream'],
  ['onStrong', '--nib-on-cream'],
  ['shade', '--nib-shade'],
  ['line', '--nib-line'],
  ['glass', '--nib-glass'],
  ['glass2', '--nib-glass2'],
  ['amb', '--nib-amb-k'],
  ['glow', '--nib-glow-k'],
];
const CLOCK = ['--nib-bg', '--nib-glow', '--nib-gx', '--nib-gy'];
const DARK = ['--nib-dark-room', '--nib-dark-panel'];

export interface RoomOptions {
  /** reads a cover (tests give their own) */
  colours?: (url: string) => Promise<Look | null>;
  /** the hour of the day (tests give their own) */
  hour?: () => number;
}

export function startRoom(spotify: SpotifyAdapter, opts: RoomOptions = {}): () => void {
  const root = document.documentElement;
  const read = opts.colours ?? coverColours;
  const hour = opts.hour ?? hourNow;
  const set = (k: string, v: string) => root.style.setProperty(k, v);

  // the clock
  const day = () => {
    const { phase, bg, glow, gx, gy } = lightAt(hour());
    set('--nib-bg', bg);
    set('--nib-glow', glow);
    set('--nib-gx', gx);
    set('--nib-gy', gy);
    root.dataset.light = phase;
  };
  const shown = () => {
    if (document.visibilityState === 'visible') day();
  };
  day();
  const timer = setInterval(day, EVERY_MS);
  document.addEventListener('visibilitychange', shown);
  window.addEventListener('focus', day);

  // the record
  // Spotify's songchange can fire before its player data has the new song, so the cover is read again on a light
  // tick too, as the sidebar's player is: the room never stays a song behind
  let cover = $state<string | null>(spotify.nowPlaying().track?.coverUrl ?? null);
  const look = () => (cover = spotify.nowPlaying().track?.coverUrl ?? null);
  const offSong = spotify.onSongChange(look);
  const ticker = setInterval(look, TICK_MS);

  const paint = (g: Ground | null) => {
    if (!g) {
      for (const [, k] of TOKENS) root.style.removeProperty(k);
      delete root.dataset.ground;
      return;
    }
    for (const [name, k] of TOKENS) set(k, g[name]);
    root.dataset.ground = g.scheme;
  };

  const stopEffects = $effect.root(() => {
    let look = $state.raw<{ tone: CoverTone | null; palette: Palette | null } | null>(null);
    // the cover's colours; the room keeps the last record's until the new one's are read, then fades across
    $effect(() => {
      const url = cover;
      if (!url) {
        // (no song, or one with no cover: once it's clear this isn't just the gap between songs)
        const later = setTimeout(() => (look = null), HOLD_MS);
        return () => clearTimeout(later);
      }
      let current = true;
      void read(url).then((l) => {
        if (current) look = l && { tone: l.tone, palette: l.palette };
      });
      return () => {
        current = false;
      };
    });
    $effect(() => paint(roomFor(roomSettings.room === 'record' ? (look?.tone ?? null) : null, roomSettings.scheme)));
    // Spotify's own panels (its right panel, beside the bottom bar) are made for dark, with white text and dark
    // pictures: they get the record's room held dark, whatever Tune the room says (the clock's dark room otherwise)
    $effect(() => {
      const dark = roomSettings.room === 'record' && look?.tone ? roomFor(look.tone, 'dark') : null;
      if (dark) {
        set('--nib-dark-room', dark.ground);
        set('--nib-dark-panel', dark.surface);
      } else for (const k of DARK) root.style.removeProperty(k);
    });
    $effect(() => set('--nib-amb', glowFor({ playing: !!look, palette: look?.palette ?? null }).amb));
  });

  return () => {
    stopEffects();
    offSong();
    clearInterval(ticker);
    clearInterval(timer);
    document.removeEventListener('visibilitychange', shown);
    window.removeEventListener('focus', day);
    paint(null);
    for (const k of [...CLOCK, ...DARK, '--nib-amb']) root.style.removeProperty(k);
    delete root.dataset.light;
  };
}
