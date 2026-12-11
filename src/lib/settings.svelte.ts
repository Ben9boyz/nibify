// Nibify's settings, kept on this computer in localStorage under one key, nibify:settings: what the room follows
// and whether it's held light or dark (Tune the room, #6), the view last used, 2D or 3D (#5), and where the player
// is: the Nibify sidebar, or Spotify's own bottom bar with nibify's record in it.
import type { View } from '../home';

export type RoomFollows = 'record' | 'clock';
export type RoomScheme = 'auto' | 'light' | 'dark';
export type PlayerPlace = 'sidebar' | 'bar';
/** how an album opens in the 2D view: a drop-down under its row, or pulled out, turned over, filling the view */
export type AlbumOpens = 'drop' | 'pull';
export interface Settings {
  room: RoomFollows;
  scheme: RoomScheme;
  view: View;
  player: PlayerPlace;
  albumOpens: AlbumOpens;
}

const KEY = 'nibify:settings';

export function loadSettings(): Settings {
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // (a broken setting: the defaults)
  }
  return {
    room: saved.room === 'clock' ? 'clock' : 'record',
    scheme: saved.scheme === 'light' || saved.scheme === 'dark' ? saved.scheme : 'auto',
    view: saved.view === '3d' ? '3d' : '2d',
    player: saved.player === 'bar' ? 'bar' : 'sidebar',
    albumOpens: saved.albumOpens === 'pull' ? 'pull' : 'drop',
  };
}

export const settings = $state<Settings>(loadSettings());

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...settings }));
  } catch {
    // (no storage: it just won't be remembered)
  }
}

export function setRoomFollows(room: RoomFollows): void {
  settings.room = room;
  save();
}
export function setRoomScheme(scheme: RoomScheme): void {
  settings.scheme = scheme;
  save();
}
export function setView(view: View): void {
  if (settings.view === view) return;
  settings.view = view;
  save();
}
export function setPlayer(player: PlayerPlace): void {
  settings.player = player;
  save();
}
export function setAlbumOpens(albumOpens: AlbumOpens): void {
  settings.albumOpens = albumOpens;
  save();
}
