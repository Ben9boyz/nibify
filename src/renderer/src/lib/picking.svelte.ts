// Picking songs in a list on screen (lib/selection.ts's rules), shared by the album, mix and search pages: reactive, with the
// keys read straight off the click (Ctrl / Cmd adds or takes away, Shift picks a run). Songs are picked by their
// entry's key, so the picks follow the songs through moves, removals and reloads.
// Also what a right-click and a drag do with what's picked, and how a selection is let go: Esc, or a click on empty
// space, wherever the focus is.
import { Selection } from './selection'
import { menu, openMenu, openMenuForMany, songLink, type MenuExtra, type MenuSong } from './menu.svelte'
import { startDrag } from './drag.svelte'
import { queue } from './queue.svelte'
import { songsLabel } from './format'

/** A click on one of these is not a click on empty space: songs, the selection bar, the menu, and other controls. */
const NOT_EMPTY = '[role="option"], [role="toolbar"], [role="menu"], button, input, a, [draggable="true"]'

export function picker<T>(opts: { list: () => readonly T[]; key: (t: T) => string; song: (t: T) => MenuSong }) {
  const selection = new Selection()
  const state = $state({ version: 0 })
  const changed = (): void => void (state.version += 1)
  const order = (): string[] => opts.list().map(opts.key)
  /** the picked items, in list order */
  const items = (): T[] => {
    void state.version // (read reactively)
    return selection.pick(opts.list(), opts.key)
  }

  const picks = {
    has(t: T): boolean {
      void state.version
      return selection.has(opts.key(t))
    },
    /** how many are picked (of the songs in the list now) */
    get size(): number {
      return items().length
    },
    click(t: T, e: MouseEvent | KeyboardEvent): void {
      selection.click(opts.key(t), order(), { toggle: e.metaKey || e.ctrlKey, range: e.shiftKey })
      changed()
    },
    /** before a drag or a right-click: keeps a selection that includes `t`, else picks `t` alone */
    press(t: T): void {
      selection.press(opts.key(t), order())
      changed()
    },
    clear(): void {
      selection.clear()
      changed()
    },
    items,
    /** the picked songs, in list order */
    songs: (): MenuSong[] => items().map(opts.song),
    /** right-click on a song: the menu for everything picked, if it is one of several picked */
    menu(e: MouseEvent, t: T, extras: MenuExtra[] = []): void {
      picks.press(t)
      const picked = picks.songs()
      if (picked.length > 1) openMenuForMany(picked, e)
      else openMenu(opts.song(t), e, extras)
    },
    /** a drag from a song: carries it, or everything picked if it is one of them */
    drag(e: DragEvent, t: T): void {
      picks.press(t)
      const picked = picks.songs()
      const songs = picked.length > 1 ? picked : [opts.song(t)]
      startDrag(e, { label: songsLabel(songs), songs: async () => songs, links: songs.map(songLink) })
    },
  }

  // Esc (not one an open menu, a name being typed or the queue drawer takes), or a click on empty space, lets go
  $effect(() => {
    let menuWasOpen = false
    const onkeydown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented && !queue.open && picks.size) picks.clear()
    }
    // (a click that only closes the menu leaves the picks alone)
    const onpointerdown = (): void => void (menuWasOpen = menu.open)
    const onclick = (e: MouseEvent): void => {
      const target = e.target instanceof Element ? e.target : null
      if (!menuWasOpen && picks.size && !target?.closest(NOT_EMPTY)) picks.clear()
    }
    addEventListener('keydown', onkeydown)
    addEventListener('pointerdown', onpointerdown, true)
    addEventListener('click', onclick)
    return () => {
      removeEventListener('keydown', onkeydown)
      removeEventListener('pointerdown', onpointerdown, true)
      removeEventListener('click', onclick)
    }
  })

  return picks
}
