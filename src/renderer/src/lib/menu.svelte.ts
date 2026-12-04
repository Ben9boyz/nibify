// The song menu (⋯ or right-click on any song): one at a time, for one song, at a point on screen.

import type { QueueItem } from '@shared/types'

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
  extras: [] as MenuExtra[],
})

let returnTo: HTMLElement | null = null

function show(song: MenuSong, x: number, y: number, from: HTMLElement | null, extras: MenuExtra[]): void {
  menu.x = x
  menu.y = y
  menu.song = song
  menu.extras = extras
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
