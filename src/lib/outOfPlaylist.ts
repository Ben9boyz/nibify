// Songs taken out of a playlist of yours, with Undo beside it: by Spotify's own right-click on a song in an open playlist
// (lib/menu.ts hands it the playlist), by Delete, or several picked together (parts/AlbumDrop.svelte).
import type { AlbumSong, PutBack, SpotifyAdapter } from '../spotify/adapter';
import { offer } from './undo';

/** how the last one went, for the Report (no names) */
let last = '';
export const outReport = (): string => last || '(none yet)';

/** Where `gone` stood in `all` (the playlist's own order): each run of them, and the song it came after. */
export function placesOf(all: readonly AlbumSong[], gone: ReadonlySet<AlbumSong>): PutBack[] {
  const runs: PutBack[] = [];
  let after: AlbumSong | null = null;
  let run: PutBack | null = null;
  for (const s of all) {
    if (!gone.has(s)) [after, run] = [s, null];
    else if (run) run.uris.push(s.uri);
    else runs.push((run = { uris: [s.uri], after: after && { uri: after.uri, uid: after.uid } }));
  }
  return runs;
}

/** Never throws: what came of it is said. True when they're out. */
export async function outOfPlaylist(spotify: SpotifyAdapter, list: { uri: string; name: string; songs: readonly AlbumSong[] }, songs: readonly AlbumSong[]): Promise<boolean> {
  const what = songs.length === 1 ? songs[0]!.name : `${songs.length} songs`;
  const from = list.name || 'the playlist';
  const places = placesOf(list.songs, new Set(songs));
  try {
    await spotify.removeFromPlaylist(list.uri, songs);
  } catch (e) {
    last = `refused: ${e instanceof Error ? e.message : String(e)}`.slice(0, 120);
    offer({ what: 'songs out', text: `Couldn't remove ${what} from ${from}` });
    return false;
  }
  last = `${songs.length} removed`;
  offer({
    what: 'songs out',
    text: `Removed ${what} from ${from}`,
    undone: `Put back in ${from}`,
    sorry: `Couldn't put ${songs.length === 1 ? 'it' : 'them'} back`,
    back: async () => {
      await spotify.putBack(list.uri, places);
      last += ' · put back';
    },
  });
  return true;
}
