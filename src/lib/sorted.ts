// A playlist's songs by one of its columns, in the drop-down and nibify's sleeve. Only how they're shown: the playlist
// itself is left as it is, and plays in its own order.

export type Column = 'title' | 'artist' | 'album' | 'added' | 'streams' | 'plays' | 'length';
export interface Sort {
  by: Column;
  /** the other way round from how the column first sorts */
  back: boolean;
}
interface Song {
  uri: string;
  name: string;
  artists: { name: string }[];
  album: { name: string };
  durationMs: number;
  addedAt?: number;
}

/** Pressed again it turns round, and once more it's the playlist's own order again. The title's goes on to the artist
 *  first, who stands under it (as in Spotify). */
export function nextSort(now: Sort | null, by: Column): Sort | null {
  if (now?.by !== by) return { by, back: false };
  if (!now.back) return { by, back: true };
  return by === 'title' ? { by: 'artist', back: false } : null;
}

/** which way it runs, for a screen reader and the little arrow: names and lengths from the first and shortest, dates
 *  and plays from the newest and most */
export const runs = ({ by, back }: Sort): 'ascending' | 'descending' => ((by === 'added' || by === 'plays' || by === 'streams') !== back ? 'descending' : 'ascending');

const names = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const who = (s: Song) => s.artists.map((a) => a.name).join(', ');

/** songs the same in that column keep the playlist's order */
export function sorted<S extends Song>(songs: S[], sort: Sort | null, plays: ReadonlyMap<string, number>, streams: ReadonlyMap<string, number> = new Map()): S[] {
  if (!sort) return songs;
  const compare: Record<Column, (a: S, b: S) => number> = {
    title: (a, b) => names.compare(a.name, b.name),
    // (an artist's songs together, by album)
    artist: (a, b) => names.compare(who(a), who(b)) || names.compare(a.album.name, b.album.name),
    album: (a, b) => names.compare(a.album.name, b.album.name),
    added: (a, b) => (a.addedAt ?? 0) - (b.addedAt ?? 0),
    streams: (a, b) => (streams.get(a.uri) ?? 0) - (streams.get(b.uri) ?? 0),
    plays: (a, b) => (plays.get(a.uri) ?? 0) - (plays.get(b.uri) ?? 0),
    length: (a, b) => a.durationMs - b.durationMs,
  };
  const by = compare[sort.by];
  const way = runs(sort) === 'ascending' ? 1 : -1;
  return [...songs].sort((a, b) => way * by(a, b));
}

// Each playlist keeps how it was last sorted, as in Spotify.
const KEY = 'nibify:sorts';
/** plenty of playlists to remember; the one sorted longest ago goes first */
const KEPT = 300;
const COLUMNS: Column[] = ['title', 'artist', 'album', 'added', 'streams', 'plays', 'length'];

function kept(): Record<string, Sort> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return saved && typeof saved === 'object' ? (saved as Record<string, Sort>) : {};
  } catch {
    return {};
  }
}

export function sortOf(playlist: string): Sort | null {
  const s = kept()[playlist];
  return s && COLUMNS.includes(s.by) ? { by: s.by, back: s.back === true } : null;
}

export function keepSort(playlist: string, sort: Sort | null): void {
  const { [playlist]: _, ...others } = kept();
  try {
    localStorage.setItem(KEY, JSON.stringify(sort ? Object.fromEntries([...Object.entries(others).slice(1 - KEPT), [playlist, sort]]) : others));
  } catch {
    // (no storage: it just won't be remembered)
  }
}
