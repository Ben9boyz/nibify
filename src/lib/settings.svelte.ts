// Nibify's settings, kept on this computer in localStorage under one key, nibify:settings: what the room follows
// and whether it's held light or dark (Tune the room, #6), and the view last used, 2D or 3D (#5).
import type { View } from '../home';

export type RoomFollows = 'record' | 'clock';
export type RoomScheme = 'auto' | 'light' | 'dark';
export interface Settings {
  room: RoomFollows;
  scheme: RoomScheme;
  view: View;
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
