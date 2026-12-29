// Songs taken out of a playlist of yours, or moved to another place in it, with Undo beside it: by Spotify's own right-click
// on a song in an open playlist (lib/menu.ts hands it the playlist), by Delete, dragged, by Alt and the arrows, one or
// several picked together (parts/AlbumDrop.svelte).
import type { AlbumSong, PutBack, Row, SpotifyAdapter } from '../spotify/adapter';
import { offer } from './undo';

/** how the last one went, for the Report (no names) */
let last = '';
export const outReport = (): string => last || '(none yet)';

/** Where `gone` stood in `all` (the playlist's own order): each run of them, and the song it came after. */
export function placesOf(all: readonly AlbumSong[], gone: ReadonlySet<AlbumSong>): PutBack[] {
  const runs: PutBack[] = [];
  const row = ({ uri, uid }: Row): Row => ({ uri, uid });
  let after: AlbumSong | null = null;
  let run: PutBack | null = null;
  for (const s of all) {
    if (!gone.has(s)) [after, run] = [s, null];
    else if (run) run.songs.push(row(s));
    else runs.push((run = { songs: [row(s)], after: after && row(after) }));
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

/** `all` with `moving` put in before the one at `slot` (its length: last), and what they then come after. Null when that
 *  changes nothing. */
export function arranged(all: readonly AlbumSong[], moving: ReadonlySet<AlbumSong>, slot: number): { songs: AlbumSong[]; after: AlbumSong | null } | null {
  const before = all.slice(0, slot).filter((s) => !moving.has(s));
  const songs = [...before, ...all.filter((s) => moving.has(s)), ...all.slice(slot).filter((s) => !moving.has(s))];
  return songs.every((s, i) => s === all[i]) ? null : { songs, after: before.at(-1) ?? null };
}

/** one after the other: each move is told where by the ones before it */
let turn: Promise<unknown> = Promise.resolve();
const inTurn = <T>(go: () => Promise<T>): Promise<T> => {
  const done = turn.then(go);
  turn = done.catch(() => {});
  return done;
};

/** Moved, as `arranged` has it. Never throws: what came of it is said. True when they're there. */
export async function moveInPlaylist(spotify: SpotifyAdapter, list: { uri: string; name: string; songs: readonly AlbumSong[] }, songs: readonly AlbumSong[], after: AlbumSong | null): Promise<boolean> {
  const what = songs.length === 1 ? songs[0]!.name : `${songs.length} songs`;
  const places = placesOf(list.songs, new Set(songs));
  try {
    await inTurn(() => spotify.moveInPlaylist(list.uri, songs, after));
  } catch (e) {
    last = `move refused: ${e instanceof Error ? e.message : String(e)}`.slice(0, 120);
    offer({ what: 'songs moved', text: `Couldn't move ${what}` });
    return false;
  }
  last = `${songs.length} moved`;
  offer({
    what: 'songs moved',
    text: after ? `Moved ${what} to after ${after.name}` : `Moved ${what} to the top`,
    undone: 'Moved back',
    sorry: `Couldn't move ${songs.length === 1 ? 'it' : 'them'} back`,
    back: async () => {
      for (const p of places) await inTurn(() => spotify.moveInPlaylist(list.uri, p.songs, p.after));
      last += ' · moved back';
    },
  });
  return true;
}
