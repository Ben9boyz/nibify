// An artist's full discography: where the artists named in nibify's own drop-down and sleeve lead. It opens in the
// drop-down or the sleeve itself (parts/RecordStack.svelte), so the browsing behind stays as it was; the page compact's
// right-click ("Full discography") opens is one press further. (On Spotify's own pages artists lead to Spotify's page.)
import { pageOf } from './uri';
import type { Discography, SpotifyAdapter } from '../spotify/adapter';

const idOf = (uri: string): string | null => uri.match(/^spotify:artist:([A-Za-z0-9]+)$/)?.[1] ?? null;

/** `spotify:artist:ID` → its discography page in the 2D view; null for anything else. */
export function discographyOf(uri: string): string | null {
  const id = idOf(uri);
  return id && `/accueil/discographie/${id}`;
}

/** where a name leads: an artist to that, an album or a playlist to its page */
export const hrefOf = (uri: string): string | null => discographyOf(uri) ?? pageOf(uri);

const KEEP_MS = 10 * 60_000;
const MOST = 12;
const kept = new WeakMap<SpotifyAdapter, Map<string, { at: number; data: Promise<Discography> }>>();

/** An artist's discography, kept ten minutes, so it's there when their name is pressed after being pointed at. */
export function readDiscography(spotify: SpotifyAdapter, uri: string, fresh = false): Promise<Discography> {
  let mine = kept.get(spotify);
  if (!mine) kept.set(spotify, (mine = new Map()));
  const known = mine.get(uri);
  if (!fresh && known && Date.now() - known.at < KEEP_MS) return known.data;
  const data = spotify.discography(uri);
  mine.delete(uri);
  mine.set(uri, { at: Date.now(), data });
  if (mine.size > MOST) mine.delete(mine.keys().next().value!);
  data.catch(() => mine.get(uri)?.data === data && mine.delete(uri));
  return data;
}

/** Has it read ahead. Nothing for anything but an artist. */
export function warmDiscography(spotify: SpotifyAdapter, uri: string): void {
  if (idOf(uri)) readDiscography(spotify, uri).catch(() => {});
}
