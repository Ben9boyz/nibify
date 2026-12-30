// Shuffle as Spotify has it: it keeps for each album and playlist how that's played, in order, shuffled or by Smart Shuffle,
// on every device of yours, and puts it so as the record begins. That's the one that counts (the owner's ask): nibify never
// sets it for a record unless you press Shuffle for that one. Only, Spotify says nothing of it before the record
// plays, and nibify has to know which song to begin with, and what to show on a record that isn't playing: for that it's
// noted here from what plays, wherever that was started or changed. A guess, put right by what Spotify then does (playRecord.ts).
import type { NowPlaying, SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { every } from './beat';
import { timed } from './lag';

export type Way = 'off' | 'on' | 'smart';
const WAYS: Way[] = ['off', 'on', 'smart'];
export const WAY_SAID: Record<Way, string> = { off: 'Shuffle is off', on: 'Shuffle is on', smart: 'Smart Shuffle is on' };

const KEY = 'nibify:shuffle-of';
const KEPT = 500;
const LOOK_MS = 500;
/** it has stood so this many looks: as a record begins, the last one's Shuffle can be there for a moment */
const SURE = 4;

const isList = (uri: string) => uri.startsWith('spotify:playlist:');
const isRecord = (uri: string | null): uri is string => !!uri && /^spotify:(album|playlist):/.test(uri);

/** as last seen in Spotify; the newest last, for the oldest to go when there are too many */
let ways: Map<string, Way> | null = null;
/** pressed here for a record that isn't playing: Spotify is told once it does */
const asked = new Map<string, Way>();
let changed = $state(0);
const all = (): Map<string, Way> => {
  if (ways) return ways;
  ways = new Map();
  try {
    for (const s of (localStorage.getItem(KEY) ?? '').split(' ')) {
      const [, way, kind, id] = /^([012])(a|p)(\w+)$/.exec(s) ?? [];
      if (id) ways.set(`spotify:${kind === 'a' ? 'album' : 'playlist'}:${id}`, WAYS[Number(way)]!);
    }
  } catch {
    // (no storage: known till Spotify closes)
  }
  return ways;
};

function keep(uri: string, way: Way): void {
  const map = all();
  if (map.get(uri) === way) return;
  map.delete(uri);
  map.set(uri, way);
  if (map.size > KEPT) map.delete(map.keys().next().value!);
  changed++;
  try {
    localStorage.setItem(KEY, [...map].map(([u, w]) => `${WAYS.indexOf(w)}${isList(u) ? 'p' : 'a'}${u.split(':')[2]}`).join(' '));
  } catch {
    // (as above)
  }
}

export const wayNow = (now: Pick<NowPlaying, 'shuffle' | 'smart'>): Way => (now.smart ? 'smart' : now.shuffle ? 'on' : 'off');
/** a playlist never seen: as most of yours are; too few seen to tell, shuffled, as Spotify's own Play does. (Guessed wrong,
 *  one song begins and another takes its place 1.2 s later: the owner's Report) */
const ENOUGH = 3;
const asMost = (): Way => {
  const seen = [...all()].filter(([uri]) => isList(uri));
  return seen.length >= ENOUGH && seen.filter(([, way]) => way === 'off').length * 2 > seen.length ? 'off' : 'on';
};
/** how it will be played, as far as is known. Never seen: a playlist as above, an album in order */
export const wayOf = (uri: string): Way => (void changed, asked.get(uri) ?? all().get(uri) ?? (isList(uri) ? asMost() : 'off'));

/** Shuffle pressed on a record that isn't playing: the next way each time, as Spotify's own button goes round */
export function nextWay(uri: string): void {
  const round = isList(uri) ? WAYS : WAYS.slice(0, 2);
  asked.set(uri, round[(round.indexOf(wayOf(uri)) + 1) % round.length]!);
  changed++;
}
/** what was pressed for it, now that it's to be played; undefined: nothing, it's as Spotify has it */
export function askedFor(uri: string): Way | undefined {
  const way = asked.get(uri);
  if (!way) return;
  asked.delete(uri);
  keep(uri, way);
  return way;
}

/** Shuffle was pressed for what plays, and this is what it came to */
export function pressedTo({ contextUri, ...now }: NowPlaying): void {
  if (isRecord(contextUri)) keep(contextUri, wayNow(now));
}

/** for the Report */
export const waysReport = (): string => {
  const seen = [...all().values()];
  return `${seen.length} records seen: ${WAYS.map((w) => `${seen.filter((s) => s === w).length} ${w}`).join(', ')}`;
};

export function startShuffleMemory(spotify: SpotifyAdapter): Unsubscribe {
  let last = '';
  let times = 0;
  const look = () => {
    const now = spotify.nowPlaying();
    const uri = now.contextUri;
    // (mixed by nibify itself, where Spotify's shuffle doesn't: its Shuffle may be off, and it's shuffled all the same)
    if (!isRecord(uri) || now.mixed || now.cant?.shuffle) return void (last = '');
    const seen = `${uri} ${wayNow(now)}`;
    times = seen === last ? times + 1 : 1;
    last = seen;
    if (times === SURE) keep(uri, wayNow(now));
  };
  const off = every(timed('shuffle: as Spotify has it', look), LOOK_MS, { unseen: true });
  return () => {
    off();
    asked.clear();
    ways = null;
  };
}
