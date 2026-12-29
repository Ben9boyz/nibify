// Albums and playlists read for the drop-down and nibify's sleeve, kept a moment: read ahead while a cover is pointed
// at, so its songs are there when it's pressed, and not read twice.
import type { Album, SpotifyAdapter } from '../spotify/adapter';

/** What was read of a playlist no longer holds (it has changed): asked again next time. */
export const forgetRecord = (spotify: SpotifyAdapter, uri: string): void => void kept.get(spotify)?.delete(uri);

/** an album doesn't change; a playlist may, so only what was read just now counts */
const KEEP_MS = { album: 60 * 60_000, playlist: 10_000 };
const MOST = 12;

const kept = new WeakMap<SpotifyAdapter, Map<string, { at: number; record: Promise<Album> }>>();

/** the playlists read last, as they were: one opened again shows its songs at once, and is read again behind them */
const lasts = new WeakMap<SpotifyAdapter, Map<string, { at: number; record: Album }>>();
const LAST_MS = 60 * 60_000;

/** A playlist as it was when it was last read, up to an hour ago. */
export function lastRead(spotify: SpotifyAdapter, uri: string): Album | null {
  const last = lasts.get(spotify)?.get(uri);
  return last && Date.now() - last.at < LAST_MS ? last.record : null;
}

export function readRecord(spotify: SpotifyAdapter, uri: string): Promise<Album> {
  let mine = kept.get(spotify);
  if (!mine) kept.set(spotify, (mine = new Map()));
  const list = uri.startsWith('spotify:playlist:');
  const known = mine.get(uri);
  if (known && Date.now() - known.at < KEEP_MS[list ? 'playlist' : 'album']) return known.record;
  const record = list ? spotify.playlist(uri) : spotify.album(uri);
  mine.delete(uri);
  mine.set(uri, { at: Date.now(), record });
  if (mine.size > MOST) mine.delete(mine.keys().next().value!);
  if (list) {
    const at = Date.now();
    record.then(
      (read) => {
        let last = lasts.get(spotify);
        if (!last) lasts.set(spotify, (last = new Map()));
        // (an older answer that comes last isn't taken)
        if ((last.get(uri)?.at ?? 0) > at) return;
        last.delete(uri);
        last.set(uri, { at, record: read });
        if (last.size > MOST) last.delete(last.keys().next().value!);
      },
      () => {},
    );
  }
  // (one that couldn't be read is asked again next time)
  record.catch(() => mine.get(uri)?.record === record && mine.delete(uri));
  return record;
}
