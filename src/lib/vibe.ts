// Which records of the library go with what's on now (full screen's three at the edge, parts/RecordPicker). By the moods
// the 2D view reads of songs, playlists and albums (accueil's index.js, kept under `accueil:moods`), by the folder its artist
// is mostly in (`accueil:styles`), and by the artist. With none of that known, the latest ones.
import type { ShelfRecord, SpotifyAdapter } from '../spotify/adapter';

export interface OnNow {
  /** the song */
  uri: string;
  artists: readonly string[];
  /** what not to offer: its album, and what it plays from */
  from: readonly (string | null | undefined)[];
}
export interface Known {
  /** the moods of songs, albums and playlists, the strongest first */
  moods: Record<string, readonly string[] | null | undefined>;
  /** the folder of each artist, by its name in small letters, and of each playlist */
  artists: Record<string, string>;
  playlists: Record<string, string>;
}

/** 0 to 1, the same each time for the same two: another song of the mood brings other records of it */
function chance(a: string, b: string): number {
  let h = 2166136261;
  for (const c of a + b) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}
const VARIED = 'Variée';

const artistsOf = (r: ShelfRecord) => r.by.toLowerCase().split(', ');
const sameArtist = (r: ShelfRecord, now: OnNow) => r.uri.startsWith('spotify:album:') && now.artists.some((a) => artistsOf(r).includes(a.toLowerCase()));

/** how near a record is to what's on; `at`: how long ago it was last played, 0 (just now) to 1 */
function nearness(r: ShelfRecord, at: number, now: OnNow, k: Known): number {
  const mine = (k.moods[now.uri] ?? []).filter((m) => m !== VARIED);
  const its = (k.moods[r.uri] ?? []).filter((m) => m !== VARIED);
  let n = (1 - at) * 0.5 + chance(now.uri, r.uri);
  if (mine[0] && mine[0] === its[0]) n += 4;
  else if (mine.some((m) => its.includes(m))) n += 2.5;
  // (known to be another mood: later than one nothing is known of)
  else if (mine.length && its.length) n -= 1.5;
  const folder = now.artists.map((a) => k.artists[a.toLowerCase()]).find(Boolean);
  if (folder && (k.playlists[r.uri] === folder || artistsOf(r).some((a) => k.artists[a] === folder))) n += 1.5;
  if (sameArtist(r, now)) n += 2;
  return n;
}

/** the library's records, the nearest to what's on first */
export function byVibe(shelf: { albums: ShelfRecord[]; playlists: ShelfRecord[] }, now: OnNow, k: Known): ShelfRecord[] {
  return [shelf.albums, shelf.playlists]
    .flatMap((list) => list.map((r, i) => ({ r, n: nearness(r, i / list.length, now, k) })))
    .filter(({ r }) => r.imageUrl && !now.from.includes(r.uri))
    .sort((a, b) => b.n - a.n)
    .map(({ r }) => r);
}

/** the first `n` of them, no more than one by the artist that's on */
export function pickVibe(ranked: ShelfRecord[], now: OnNow, n = 3): ShelfRecord[] {
  let own = 0;
  const fine = ranked.filter((r) => !sameArtist(r, now) || ++own === 1);
  return (fine.length < n ? ranked : fine).slice(0, n);
}

/** what the 2D view has found out so far */
export function known(spotify: Pick<SpotifyAdapter, 'stored'>): Known {
  const read = (key: string): any => {
    try {
      return JSON.parse(spotify.stored(key) ?? 'null') ?? {};
    } catch {
      return {};
    }
  };
  const styles = read('accueil:styles');
  return { moods: { ...read('accueil:moods').items }, artists: styles.byName ?? {}, playlists: styles.playlists ?? {} };
}

/** Three records that go with the song. What isn't known of it, and of the likeliest few albums, is asked for (it's kept: a
 *  library's albums become known as it's listened to). */
export async function vibeOf(spotify: SpotifyAdapter, shelf: { albums: ShelfRecord[]; playlists: ShelfRecord[] }, now: OnNow, k: Known): Promise<ShelfRecord[]> {
  const ask = [{ uri: now.uri, name: '' }, ...byVibe(shelf, now, k).slice(0, 12)].filter((r) => !(r.uri in k.moods)).slice(0, 6);
  if (ask.length) Object.assign(k.moods, await spotify.moods(ask).catch(() => ({})));
  return pickVibe(byVibe(shelf, now, k), now);
}
