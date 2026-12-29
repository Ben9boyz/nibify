// Right-click on Nibify's own rows opens Spotify's own menu for that song, album or playlist. Spotify's menus are
// React and need Spotify's React around them, so the 2D view (compact) hosts them: its NibifyMenuHost answers the
// window event nibify:menu { uri, x, y } (see vendor/spicetify-compact/NIBIFY-CHANGES.md). Where nothing hosts
// them, the right-click is left alone.
// A song in a playlist is asked for with the playlist too (`within`), in the words Spotify's own song menu takes them
// (its TrackMenu, Spotify 1.3.13): it then has all it has in Spotify's own playlist, "Remove from this playlist" too.
import type { AlbumSong } from '../spotify/adapter';

export interface Within {
  uid?: string;
  contextUri: string;
  contextName?: string;
  albumUri?: string;
  artists?: { name: string; uri: string }[];
  canBeRemovedFromPlaylist: boolean;
  removePlaylistItems?: () => void;
}
/** what Spotify's menu is told of a song in a playlist; `remove`: takes it out (not there: it may not be) */
export function within(list: { uri: string; name: string }, song: AlbumSong, remove?: () => void): Within {
  let done = false;
  return {
    uid: song.uid,
    contextUri: list.uri,
    contextName: list.name,
    albumUri: song.album.uri || undefined,
    artists: song.artists.map(({ name, uri }) => ({ name, uri })),
    canBeRemovedFromPlaylist: !!remove,
    // (what it hands over isn't the same in every Spotify: which song it was opened on is known here. Once a menu)
    removePlaylistItems: remove && (() => void (done || ((done = true), remove()))),
  };
}

/** Opens Spotify's menu for `uri` where `e` happened; false (and `e` untouched) when no menu can be shown. */
export function spotifyMenu(uri: string, e: MouseEvent, song?: Within): boolean {
  if (!uri.startsWith('spotify:') || !document.querySelector('[data-nib-menu-host]')) return false;
  e.preventDefault();
  e.stopPropagation();
  window.dispatchEvent(new CustomEvent('nibify:menu', { detail: { uri, x: e.clientX, y: e.clientY, ...(song ? { song } : {}) } }));
  return true;
}
