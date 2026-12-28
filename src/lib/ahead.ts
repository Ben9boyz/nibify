// The next song's cover, read while the one playing plays: its colours, its blurred picture and its record's pressing
// (coverColours.ts, pressing.ts) are there when the song changes, so the room fades at once and the record is itself
// from its first turn, with nothing left to work out in the moment everything moves. Done when the window has nothing
// else to do; not while it's hidden, nor in Lite mode.
import { coverColours } from './coverColours';
import { isDrawn, pressingAhead } from './pressing';
import { settings } from './settings.svelte';
import { shuffledPress } from './shuffled';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

/** a song just begun has its own things to settle first; skipping through songs, none is read ahead */
const WAIT_MS = 2500;

export function startAhead(spotify: SpotifyAdapter, { read = coverColours, waitMs = WAIT_MS } = {}): Unsubscribe {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let had: string | null = null;
  const go = async () => {
    if (document.hidden || settings.lite) return;
    const { queued, nextFrom } = spotify.queue();
    const url = (queued[0] ?? nextFrom[0])?.track.coverUrl ?? null;
    // (the same record going on: it's all there already)
    if (!url || url === had || url === spotify.nowPlaying().track?.coverUrl) return;
    had = url;
    const look = await read(url).catch(() => null);
    const press = settings.press === 'random' ? shuffledPress(url) : settings.press;
    const now = spotify.nowPlaying().track?.coverUrl;
    if (look?.palette && now && isDrawn(press)) await pressingAhead(press, look.palette, url, now);
  };
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => void go(), { timeout: 4000 }) : void go()), waitMs);
  };
  const offs = [spotify.onSongChange(soon), spotify.onQueueChange(soon)];
  soon();
  return () => {
    clearTimeout(timer);
    for (const off of offs) off();
  };
}
