// Play on an album or playlist, wherever it's pressed (its cover in the 2D view, its pin, the library, its drop-down and
// sleeve): always from its start, or in any order while Spotify's shuffle is on. Asked for by its address alone, Spotify
// goes on from the song it stopped at; that has a button of its own (leftOff.ts).
import type { SpotifyAdapter } from '../spotify/adapter';
import { byDisc } from './byDisc';
import { wantsShuffle } from './lock.svelte';
import { tryTo } from './say';

export const isRecord = (uri: string | null | undefined): uri is string => !!uri && /^spotify:(album|playlist):/.test(uri);

export async function playRecord(spotify: SpotifyAdapter, uri: string, then?: () => void): Promise<void> {
  const list = uri.startsWith('spotify:playlist:');
  const begin = async () => {
    if (spotify.nowPlaying().shuffle) {
      wantsShuffle(uri);
      return spotify.playShuffled(uri);
    }
    // (can't be read: Spotify may still play it)
    const songs = await (list ? spotify.playlist(uri) : spotify.album(uri)).then((a) => a.songs).catch(() => []);
    const first = list ? songs[0] : byDisc(songs)[0]?.tracks[0];
    return spotify.playAlbum(uri, first?.uri);
  };
  await tryTo(`play this ${list ? 'playlist' : 'album'}`, begin(), then);
}
