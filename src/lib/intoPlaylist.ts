// Songs put in a playlist of yours, said with Undo beside it: those already there aren't put in again. Dropped on it in
// the library (parts/LibraryView.svelte), or picked in an open record (parts/AlbumDrop.svelte).
import type { PlaylistRef, SpotifyAdapter } from '../spotify/adapter';
import { offer, offerUndo } from './undo';

/** the ones put in last, the latest first: they're at hand the next time */
let lately: string[] = [];

const atFoot = (text: string) => offer({ what: 'songs', text });

/** Never throws: what came of it is said (`say`: elsewhere than at the window's foot). True when they're all in it. */
export async function intoPlaylist(spotify: SpotifyAdapter, list: PlaylistRef, uris: readonly string[], say = atFoot): Promise<boolean> {
  try {
    const have = new Set((await spotify.playlist(list.uri).catch(() => null))?.songs.map((t) => t.uri) ?? []);
    const fresh = [...new Set(uris)].filter((u) => !have.has(u));
    lately = [list.uri, ...lately.filter((u) => u !== list.uri)].slice(0, 3);
    if (!fresh.length) {
      say(`Already in ${list.name}`);
      return true;
    }
    const from = await spotify.addToPlaylist(list.uri, fresh);
    const text = `Added ${fresh.length === 1 ? '1 song' : `${fresh.length} songs`} to ${list.name}`;
    if (from === null) say(text);
    else offerUndo(spotify, { uri: list.uri, uris: fresh, from, text });
    return true;
  } catch {
    say(`Couldn't add to ${list.name}`);
    return false;
  }
}

/** …and in one made for them. Nothing to undo: it would leave an empty one. */
export async function intoNewPlaylist(spotify: SpotifyAdapter, name: string, uris: readonly string[]): Promise<boolean> {
  let made: PlaylistRef | null = null;
  try {
    made = await spotify.makePlaylist(name);
    const all = [...new Set(uris)];
    await spotify.addToPlaylist(made.uri, all);
    atFoot(`Made ${name}, with ${all.length === 1 ? '1 song' : `${all.length} songs`}`);
    lately = [made.uri, ...lately].slice(0, 3);
    return true;
  } catch {
    atFoot(made ? `Made ${name}, but couldn't put the songs in it` : `Couldn't make ${name}`);
    return false;
  }
}

/** The playlists songs can be put in, `but` for one; the ones used last come first. */
export async function playlistsFor(spotify: SpotifyAdapter, but?: string): Promise<{ lately: PlaylistRef[]; all: PlaylistRef[] }> {
  const all = (await spotify.playlists()).filter((p) => p.uri !== but);
  const first = lately.map((u) => all.find((p) => p.uri === u)).filter((p) => !!p);
  return { lately: first, all: all.filter((p) => !first.includes(p)) };
}
