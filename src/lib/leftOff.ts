// Where you left off in each album and playlist: the song and how far into it, so its drop-down can put the needle back
// there ("Continue"). Taken down as it plays in its own order: shuffled, there's no place to go back to. Kept on this
// computer only. How far through it that is, is the outline round its cover (twod/cards.ts).
import { every } from './beat';
import { byDisc } from './byDisc';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { timed } from './lag';

export interface Place {
  song: string;
  ms: number;
  /** when you were there (ms since 1970) */
  at: number;
  /** for the 2D view's "Left halfway": the song's name, how much of it was left, and that it isn't the one begun with */
  name?: string;
  left?: number;
  moved?: boolean;
  /** how far through all of it (0–1); 1: played to its end */
  far?: number;
  /** where each song but the first begins in it (0–1), for the gaps in that outline; none of a long one */
  cuts?: number[];
}
const KEY = 'nibify:left-off';
/** the one playing, by itself: it's written every few seconds, the others only as you go from one to another */
const NOW_KEY = 'nibify:left-off-now';
/** plenty of records; the one left longest ago goes first */
const KEPT = 300;
const LOOK_MS = 5000;
/** listened to for this long before its place counts: Play pressed by mistake doesn't lose the last one */
const HEARD_MS = 20_000;
/** with more songs than this a gap for each would leave no line */
const MOST_CUTS = 40;
/** nothing to go back to this near the start, or the end */
const EDGE_MS = 30_000;
/** its last song this near its end: it's been played through (looked at every few seconds) */
const END_MS = 12_000;
/** it goes on a moment before, so you hear where you are */
const BEFORE_MS = 2000;

let places: Map<string, Place> | null = null;

const isPlace = (p: unknown): p is Place => !!p && typeof (p as Place).song === 'string' && (p as Place).ms >= 0 && (p as Place).at > 0;
function read(key: string): [string, unknown][] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return v && typeof v === 'object' ? Object.entries(v) : [];
  } catch {
    return [];
  }
}
function write(key: string, all: Iterable<[string, Place]>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(all)));
  } catch {
    // (no storage: it's known until Spotify closes)
  }
}
const all = (): Map<string, Place> => (places ??= new Map([...read(KEY), ...read(NOW_KEY)].filter((e): e is [string, Place] => isPlace(e[1]))));

const heeders = new Set<() => void>();
/** called when a place has changed or been cleared */
export function onPlaces(cb: () => void): Unsubscribe {
  heeders.add(cb);
  return () => heeders.delete(cb);
}
const changed = () => heeders.forEach((cb) => cb());

/** How far through it you are, 0–1; null when it's hardly begun, or not known. */
export function farIn(uri: string): number | null {
  const p = all().get(uri);
  return p?.far !== undefined && (p.moved || p.ms >= EDGE_MS || p.far === 1) ? p.far : null;
}
/** Where each of its songs but the first begins (0–1); none when it isn't known, or they're too many to tell apart. */
export const cutsIn = (uri: string): readonly number[] => all().get(uri)?.cuts ?? [];
/** Forgets it: as if never begun. */
export function clearPlace(uri: string): void {
  if (!all().delete(uri)) return;
  write(KEY, all());
  write(NOW_KEY, []);
  cleared = uri;
  changed();
}
/** cleared just now: while it plays on, it begins anew (heard for a while first) */
let cleared: string | null = null;

const kept = (uri: string | null): uri is string => !!uri && /^spotify:(album|playlist):/.test(uri);

/** Where you left off in it, among its songs as they are now; null when there's nothing to go back to: never played,
 *  hardly begun, played to its end, or the song isn't in it any more. */
export function leftOff(uri: string, songs: readonly { uri: string; durationMs: number }[]): (Place & { index: number }) | null {
  const p = all().get(uri);
  if (!p) return null;
  const index = songs.findIndex((s) => s.uri === p.song);
  if (index < 0) return null;
  if (index === 0 && p.ms < EDGE_MS) return null;
  if (index === songs.length - 1 && p.ms > songs[index]!.durationMs - EDGE_MS) return null;
  return { ...p, index };
}

/** Puts it on again from there, in its own order. */
export async function goOn(spotify: SpotifyAdapter, uri: string, { song, ms }: Place): Promise<void> {
  if (spotify.nowPlaying().shuffle) await spotify.setShuffle(false).catch(() => {});
  await spotify.playAlbum(uri, song);
  // (only once it's that song that plays: a lock may have kept another one on, which isn't to be wound)
  for (let i = 0; i < 60; i++) {
    const now = spotify.nowPlaying();
    if (now.contextUri === uri && now.track?.uri === song) {
      if (ms > BEFORE_MS) spotify.seek(ms - BEFORE_MS);
      return;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
}

export function startLeftOff(spotify: SpotifyAdapter): Unsubscribe {
  places = null;
  let on: string | null = null;
  let heard = 0;
  let first: string | null = null;
  let last = Date.now();
  /** the one playing: how much there is before each of its songs, and in all */
  let lengths: { uri: string; before: Map<string, number>; last: string; total: number; cuts: number[] } | null = null;
  let asked: string | null = null;
  const measure = async (uri: string) => {
    asked = uri;
    const list = uri.startsWith('spotify:playlist:');
    const songs = await (list ? spotify.playlist(uri) : spotify.album(uri)).then((a) => a.songs).catch(() => []);
    const order = list ? songs : byDisc(songs).flatMap((d) => d.tracks);
    if (asked !== uri || !order.length) return;
    const before = new Map<string, number>();
    const starts: number[] = [];
    let total = 0;
    for (const s of order) {
      if (total) starts.push(total);
      if (!before.has(s.uri)) before.set(s.uri, total);
      total += s.durationMs;
    }
    lengths = { uri, before, last: order.at(-1)!.uri, total, cuts: order.length > MOST_CUTS ? [] : starts.map((ms) => Math.round((ms / total) * 1000) / 1000) };
  };
  const farAt = (uri: string, song: string, ms: number, left: number): number | undefined => {
    if (lengths?.uri !== uri) return undefined;
    const before = lengths.before.get(song);
    if (before === undefined || !lengths.total) return undefined;
    if (song === lengths.last && left < END_MS) return 1;
    return Math.round(Math.min(0.99, (before + ms) / lengths.total) * 1000) / 1000;
  };
  const look = () => {
    const now = spotify.nowPlaying();
    const uri = now.contextUri;
    const since = Date.now() - last;
    last = Date.now();
    if (uri !== on) {
      // (the one left goes with the others)
      if (kept(on) && all().has(on)) {
        const list = [...all()].sort((a, b) => a[1].at - b[1].at).slice(-KEPT);
        places = new Map(list);
        write(KEY, list);
      }
      on = uri;
      heard = 0;
      first = now.track?.uri ?? null;
      return;
    }
    if (!kept(uri) || !now.track || now.paused || now.shuffle) return;
    // (a song you queued in between isn't a place on the record)
    if (uri.startsWith('spotify:album:') && now.track.album.uri !== uri) return;
    if (cleared === uri) heard = 0;
    cleared = null;
    heard += Math.min(since, 2 * LOOK_MS);
    if (asked !== uri) void measure(uri);
    if (heard < HEARD_MS) return;
    const left = Math.round(now.track.durationMs - now.positionMs);
    const far = farAt(uri, now.track.uri, now.positionMs, left);
    const place: Place = { song: now.track.uri, ms: Math.round(now.positionMs), at: Date.now(), name: now.track.name, left, ...(far === undefined ? {} : { far, cuts: lengths!.cuts }), ...(first && now.track.uri !== first ? { moved: true } : {}) };
    all().set(uri, place);
    write(NOW_KEY, [[uri, place]]);
    changed();
  };
  // (Spotify's own right-click menu: its item is the 2D view's, Extensions/accueil-core.js)
  const clear = (e: Event) => {
    const uri = (e as CustomEvent<{ uri?: string }>).detail?.uri;
    if (uri) clearPlace(uri);
  };
  window.addEventListener('nibify:clear-place', clear);
  look();
  const timer = every(timed('where you left off', look), LOOK_MS, { unseen: true });
  const off = spotify.onSongChange(look);
  return () => {
    timer();
    off();
    window.removeEventListener('nibify:clear-place', clear);
  };
}
