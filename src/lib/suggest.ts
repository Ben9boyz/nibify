// A record you haven't got that goes with the song that's on, for full screen's right edge (parts/RecordPicker.svelte): from
// Spotify's radio of the song, else what's played most of an artist its listeners like too. Not one shown a moment ago.
import { readDiscography } from './discography';
import type { ShelfRecord, SpotifyAdapter, Track } from '../spotify/adapter';

const LATELY = 12;
const lately: string[] = [];
/** which way the last one was found, for the Report */
let how = '(none yet)';
export const suggestReport = (): string => how;

export async function suggestFor(spotify: SpotifyAdapter, song: Track, yours: ReadonlySet<string>): Promise<ShelfRecord | null> {
  const own = new Set(song.artists.map((a) => a.uri));
  const fresh = (uri: string) => uri.startsWith('spotify:album:') && uri !== song.album.uri && !yours.has(uri) && !lately.includes(uri);
  const keep = (r: ShelfRecord, by: string): ShelfRecord => {
    lately.push(r.uri);
    if (lately.length > LATELY) lately.shift();
    how = by;
    return r;
  };
  const radio = await spotify.radio(song.uri).catch((e) => ((how = `radio: ${String(e?.message ?? e).slice(0, 40)}`), []));
  const near = radio.filter((t) => fresh(t.album.uri));
  // (somebody else's before another of theirs)
  const t = near.find((t) => !t.artists.some((a) => own.has(a.uri))) ?? near[0];
  if (t) return keep({ uri: t.album.uri, name: t.album.name, by: t.artists.map((a) => a.name).join(', '), imageUrl: t.coverUrl }, 'the song’s radio');
  const first = song.artists[0]?.uri;
  if (!first?.startsWith('spotify:artist:')) return null;
  const { related = [] } = await readDiscography(spotify, first).catch(() => ({ related: [] }));
  for (const a of related.slice(0, 3)) {
    const d = await readDiscography(spotify, a.uri).catch(() => null);
    const r = d?.releases.find((r) => fresh(r.uri) && d.topAlbums?.includes(r.uri)) ?? d?.releases.find((r) => fresh(r.uri) && r.kind === 'album');
    if (r) return keep({ uri: r.uri, name: r.name, by: a.name, imageUrl: r.coverUrl }, 'an artist like theirs');
  }
  return null;
}
