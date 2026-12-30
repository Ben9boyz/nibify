// How far through each album and playlist you are, for the line round its cover in the 2D view (twod/cards.ts). Only played
// in its own order: shuffled, there's no such place, and what was there stays. Played through, it's closed, and the next time
// it begins anew. Kept on this computer only. Which song to go on from is another thing: leftOff.ts.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { every } from './beat';
import { byDisc } from './byDisc';
import { timed } from './lag';

export interface Round {
  /** 0–1 */
  far: number;
  /** where each song but the first begins (0–1), for the gaps; none of a long one */
  cuts: readonly number[];
}
type Kept = Round & { at: number };

const KEY = 'nibify:rounds';
/** the one playing, by itself: it's written every few seconds, the others only as you go from one to another */
const NOW_KEY = 'nibify:rounds-now';
/** before there were rounds, how far you were was kept with your place */
const OLD_KEYS = ['nibify:left-off', 'nibify:left-off-now'];
const KEPT = 300;
const LOOK_MS = 5000;
/** on for this long before it counts: Play pressed by mistake leaves no line */
const HEARD_MS = 8000;
/** started over, or further back than you were: only after this long is where you were let go of */
const BACK_MS = 120_000;
/** its songs couldn't be read: asked for again after this */
const AGAIN_MS = 15_000;
/** its last song this near its end: played through */
const END_MS = 12_000;
/** with more songs than this a gap for each would leave no line */
const MOST_CUTS = 40;

const thou = (n: number) => Math.round(n * 1000) / 1000;

let kept: Map<string, Kept> | null = null;
/** the one playing, as it is this moment: shown from the start, kept only once it's been on for a while */
let live: { uri: string; round: Round | null } | null = null;

const isKept = (r: unknown): r is Kept => !!r && (r as Kept).at > 0 && (r as Kept).far >= 0 && (r as Kept).far <= 1 && Array.isArray((r as Kept).cuts);
function read(key: string): [string, unknown][] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return v && typeof v === 'object' ? Object.entries(v) : [];
  } catch {
    return [];
  }
}
function write(key: string, all: Iterable<[string, Kept]>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(all)));
  } catch {
    // (no storage: it's known until Spotify closes)
  }
}
const old = (): [string, Kept][] =>
  OLD_KEYS.flatMap(read).flatMap(([uri, p]) => {
    const { far, cuts, at } = (p ?? {}) as { far?: number; cuts?: number[]; at?: number };
    return far && at ? [[uri, { at, far: Math.min(1, far), cuts: cuts ?? [] }]] : [];
  });
const all = (): Map<string, Kept> => (kept ??= new Map([...old(), ...read(KEY), ...read(NOW_KEY)].filter((e): e is [string, Kept] => isKept(e[1]))));

const heeders = new Set<() => void>();
/** called when a line has grown or gone */
export function onRounds(cb: () => void): Unsubscribe {
  heeders.add(cb);
  return () => heeders.delete(cb);
}
const changed = () => heeders.forEach((cb) => cb());

/** What to draw round this one's cover; null: nothing (not begun, or it plays shuffled). */
export const roundOf = (uri: string): Round | null => (live?.uri === uri ? live.round : (all().get(uri) ?? null));

/** For the Report. */
export const roundsReport = (): string =>
  `${all().size} kept; what plays: ${live?.round ? `${Math.round(live.round.far * 100)}% of ${live.round.cuts.length ? `${live.round.cuts.length + 1} songs` : 'one song, or many'}` : why}`;
let why = 'nothing yet';

interface Lengths {
  /** where each song begins and how long it is, in ms, by uri and by name (Spotify may play another copy of a song) */
  songs: Map<string, { from: number; ms: number }>;
  total: number;
  cuts: number[];
}

export function startRounds(spotify: SpotifyAdapter): Unsubscribe {
  kept = null;
  live = null;
  const lengths = new Map<string, Lengths | null>();
  const again: ReturnType<typeof setTimeout>[] = [];
  const measure = async (uri: string) => {
    lengths.set(uri, null);
    const list = uri.startsWith('spotify:playlist:');
    const read = await (list ? spotify.playlist(uri) : spotify.album(uri)).then((a) => a.songs).catch(() => null);
    if (!read?.length) {
      why = read ? 'it holds no songs' : 'its songs could not be read';
      again.push(setTimeout(() => lengths.delete(uri), AGAIN_MS));
      return;
    }
    const order = list ? read : byDisc(read).flatMap((d) => d.tracks);
    const songs: Lengths['songs'] = new Map();
    const starts: number[] = [];
    let total = 0;
    for (const s of order) {
      if (total) starts.push(total);
      const it = { from: total, ms: s.durationMs };
      for (const k of [s.uri, `name:${s.name}`]) if (!songs.has(k)) songs.set(k, it);
      total += s.durationMs;
    }
    if (!total) return;
    lengths.set(uri, { songs, total, cuts: order.length > MOST_CUTS ? [] : starts.map((ms) => thou(ms / total)) });
    if (lengths.size > 8) lengths.delete(lengths.keys().next().value!);
    look();
  };

  /** what was on at the last look */
  let was: { uri: string; song: string; name: string; ms: number; at: number; going: boolean; shuffle: boolean } | null = null;
  let heard = 0;
  /** how far through the record this much of this song is */
  const farAt = (uri: string, w: NonNullable<typeof was>, ms: number): Round | null => {
    const l = lengths.get(uri);
    const song = l && (l.songs.get(w.song) ?? l.songs.get(`name:${w.name}`));
    if (w.shuffle || !l || !song) {
      if (w.shuffle || l) why = w.shuffle ? 'shuffled' : 'the song is not one of its own';
      return null;
    }
    const to = song.from + Math.min(ms, song.ms);
    return { far: to > l.total - END_MS ? 1 : Math.min(0.999, thou(to / l.total)), cuts: l.cuts };
  };
  /** how far it was when it came on */
  let before = 0;
  const keep = (uri: string, round: Round) => {
    if (heard < (round.far < before ? BACK_MS : HEARD_MS)) return;
    before = 0;
    const k: Kept = { ...round, at: Date.now() };
    all().set(uri, k);
    write(NOW_KEY, [[uri, k]]);
  };

  function look(): void {
    const { track, contextUri, positionMs, paused, shuffle } = spotify.nowPlaying();
    const at = Date.now();
    // (its video is the song of the record it's of)
    const uri = track?.songUri ?? track?.uri;
    // the last one, up to where it had come (looked at rarely while Spotify is out of sight)
    if (was) {
      const on = was.going ? at - was.at : 0;
      if (!was.shuffle) heard += on;
      if (was.uri !== contextUri || was.song !== uri) {
        const ms = was.ms + on;
        const round = ms > 0 ? farAt(was.uri, was, ms) : null;
        if (round) keep(was.uri, round);
      }
      if (was.uri !== contextUri) {
        if (all().has(was.uri)) {
          kept = new Map([...all()].sort((a, b) => a[1].at - b[1].at).slice(-KEPT));
          write(KEY, kept);
        }
        heard = 0;
      }
    }
    if (!track || !contextUri || !/^spotify:(album|playlist):/.test(contextUri)) {
      was = live = null;
      why = 'not an album or playlist';
      return changed();
    }
    if (was?.uri !== contextUri) {
      const far = all().get(contextUri)?.far ?? 0;
      before = far < 1 ? far : 0;
    }
    was = { uri: contextUri, song: uri!, name: track.name, ms: positionMs, at, going: !paused, shuffle };
    if (!lengths.has(contextUri)) void measure(contextUri);
    // (none of a song you queued in between)
    const round = farAt(contextUri, was, positionMs);
    live = shuffle || round ? { uri: contextUri, round } : null;
    if (round && !paused) keep(contextUri, round);
    changed();
  }

  const clear = (e: Event) => {
    const uri = (e as CustomEvent<{ uri?: string }>).detail?.uri;
    if (!uri) return;
    all().delete(uri);
    write(KEY, all());
    write(NOW_KEY, []);
    // (while it plays on, it begins anew)
    if (live?.uri === uri) (live = null), (heard = 0), (before = 0);
    changed();
  };
  window.addEventListener('nibify:clear-place', clear);
  // (Spotify closing)
  window.addEventListener('pagehide', look);
  look();
  const timer = every(timed('the line round covers', look), LOOK_MS, { unseen: true });
  const offs = [spotify.onSongChange(look), spotify.onPlayPause(look)];
  return () => {
    timer();
    offs.forEach((off) => off());
    again.forEach(clearTimeout);
    window.removeEventListener('pagehide', look);
    window.removeEventListener('nibify:clear-place', clear);
  };
}
