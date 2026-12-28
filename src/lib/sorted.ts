// A playlist's songs by one of its columns, in the drop-down and nibify's sleeve. Only how they're shown: the playlist
// itself is left as it is, and plays in its own order.

export type Column = 'title' | 'album' | 'added' | 'plays' | 'length';
export interface Sort {
  by: Column;
  /** the other way round from how the column first sorts */
  back: boolean;
}
interface Song {
  uri: string;
  name: string;
  album: { name: string };
  durationMs: number;
  addedAt?: number;
}

/** pressed again it turns round, and once more it's the playlist's own order again */
export const nextSort = (now: Sort | null, by: Column): Sort | null => (now?.by !== by ? { by, back: false } : now.back ? null : { by, back: true });

/** which way it runs, for a screen reader and the little arrow: names and lengths from the first and shortest, dates
 *  and plays from the newest and most */
export const runs = ({ by, back }: Sort): 'ascending' | 'descending' => ((by === 'added' || by === 'plays') !== back ? 'descending' : 'ascending');

const names = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** songs the same in that column keep the playlist's order */
export function sorted<S extends Song>(songs: S[], sort: Sort | null, plays: ReadonlyMap<string, number>): S[] {
  if (!sort) return songs;
  const compare: Record<Column, (a: S, b: S) => number> = {
    title: (a, b) => names.compare(a.name, b.name),
    album: (a, b) => names.compare(a.album.name, b.album.name),
    added: (a, b) => (a.addedAt ?? 0) - (b.addedAt ?? 0),
    plays: (a, b) => (plays.get(a.uri) ?? 0) - (plays.get(b.uri) ?? 0),
    length: (a, b) => a.durationMs - b.durationMs,
  };
  const by = compare[sort.by];
  const way = runs(sort) === 'ascending' ? 1 : -1;
  return [...songs].sort((a, b) => way * by(a, b));
}
