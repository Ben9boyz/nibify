// The song menu (⋯ or right-click on any song): one at a time, for one song or a few picked together, at a point
// on screen.

import type { Album, QueueItem, Track } from '@shared/types'

/** What the menu needs to know about a song, wherever it was opened: a queue item, plus the artist's id. */
export type MenuSong = QueueItem & { artistId: string | null }

/** A menu entry that only some places have (e.g. "Remove from queue" in the queue). */
export interface MenuExtra {
  label: string
  run: () => void
}

export const menu = $state({
  open: false,
  x: 0,
  y: 0,
  song: null as MenuSong | null,
  /** with several picked: all of them (the first is `song`) */
  songs: [] as MenuSong[],
  extras: [] as MenuExtra[],
  /** open straight on the mixes ("Add to mix ▸" from the selection bar) */
  startIn: 'main' as 'main' | 'mixes',
  /** goes up on every open (also over one already open), so the menu starts again on the right panel */
  seq: 0,
})

let returnTo: HTMLElement | null = null

function show(song: MenuSong, x: number, y: number, from: HTMLElement | null, extras: MenuExtra[], songs: MenuSong[] = [song], startIn: 'main' | 'mixes' = 'main'): void {
  menu.x = x
  menu.y = y
  menu.song = song
  menu.songs = songs
  menu.extras = extras
  menu.startIn = startIn
  menu.seq += 1
  menu.open = true
  returnTo = from
}

/** Right-click opens at the pointer; the ⋯ button opens under itself. `back` is where focus goes when it closes
 *  (by default what was focused, or the ⋯ button). */
export function openMenu(song: MenuSong, event: MouseEvent, extras: MenuExtra[] = [], back?: HTMLElement | null): void {
  event.preventDefault()
  event.stopPropagation()
  const from = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (event.type === 'contextmenu' || !from) show(song, event.clientX, event.clientY, back ?? (document.activeElement as HTMLElement | null), extras)
  else {
    const r = from.getBoundingClientRect()
    show(song, r.right - 220, r.bottom + 4, back ?? from, extras)
  }
}

/** The keyboard's menu key (or Shift+F10) on a song: opens under it. Returns whether it did. */
export function menuKey(song: MenuSong, event: KeyboardEvent, extras: MenuExtra[] = []): boolean {
  if (!(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return false
  event.preventDefault()
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  show(song, r.left + 40, r.bottom, el, extras)
  return true
}

export function closeMenu(): void {
  if (!menu.open) return
  menu.open = false
  returnTo?.focus()
  returnTo = null
}

/** The song that's playing, as the menu wants it. */
export const playingSong = (t: { uri: string; name: string; artist: string; ms: number; image: string | null; albumUri: string }): MenuSong => ({
  uri: t.uri,
  name: t.name,
  artist: t.artist,
  artistId: null,
  ms: t.ms,
  image: t.image,
  albumUri: t.albumUri.startsWith('spotify:album:') ? t.albumUri : null,
})

/** The menu for several songs at once (a right-click on a selection, or the selection bar's buttons). */
export function openMenuForMany(songs: MenuSong[], event: MouseEvent, startIn: 'main' | 'mixes' = 'main', extras: MenuExtra[] = []): void {
  if (songs.length === 0) return
  event.preventDefault()
  event.stopPropagation()
  const from = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (event.type === 'contextmenu' || !from) show(songs[0]!, event.clientX, event.clientY, document.activeElement as HTMLElement | null, extras, songs, startIn)
  else {
    const r = from.getBoundingClientRect()
    show(songs[0]!, r.left, r.top - 8, from, extras, songs, startIn)
  }
}

/** a song's link on open.spotify.com */
export const songLink = (s: { uri: string }): string => `https://open.spotify.com/track/${s.uri.split(':')[2] ?? ''}`

/** An album's song as the menu (and a drag) wants it: the album's cover, and its artist when the song has none. */
export const albumSong = (t: Track, a: Album | undefined): MenuSong => ({
  uri: t.uri,
  name: t.name,
  artist: t.artist,
  artistId: t.artistId ?? a?.artistId ?? null,
  ms: t.ms,
  image: a?.thumb ?? a?.image ?? null,
  albumUri: a?.uri ?? null,
})
