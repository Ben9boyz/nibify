// Dragging songs (one, a selection, or a whole record) onto a mix. While a drag is under way the sidebar shows your
// mixes, and the one under the pointer lights up. Dropped anywhere else (another app), it's Spotify links.
import type { Album, Mix } from '@shared/types'
import type { MenuSong } from './menu.svelte'
import { addToMix, tracksFor } from './library.svelte'
import { say } from './toast.svelte'

export interface DragLoad {
  /** "Blue", "3 songs", "Song 4": what's being carried */
  label: string
  /** the songs (a record's are only read when it is dropped) */
  songs: () => Promise<MenuSong[]>
  /** Spotify links for other apps */
  links: string[]
}

export const drag = $state({ active: false, label: '', over: null as string | null })
let carried: DragLoad | null = null

/** Begin a drag. A small paper label follows the pointer, saying what's carried. */
export function startDrag(e: DragEvent, load: DragLoad): void {
  carried = load
  drag.active = true
  drag.label = load.label
  const dt = e.dataTransfer
  if (!dt) return
  dt.effectAllowed = 'copyMove'
  dt.setData('text/plain', load.links.join('\n'))
  dt.setData('application/x-nibify', load.label)
  const tag = document.createElement('div')
  tag.textContent = load.label
  Object.assign(tag.style, {
    position: 'fixed',
    top: '-100px',
    padding: '6px 12px',
    borderRadius: '999px',
    background: '#efe4cf',
    color: '#2a1d10',
    font: '600 13px system-ui, sans-serif',
    whiteSpace: 'nowrap',
  })
  document.body.append(tag)
  dt.setDragImage(tag, 10, 10)
  setTimeout(() => tag.remove())
}

export function endDrag(): void {
  carried = null
  drag.active = false
  drag.over = null
}

/** Is something of ours being carried (rather than, say, a file from the desktop)? */
export const carrying = (): boolean => carried !== null

/** Dropped on a mix: add what was carried, in order. */
export async function dropOnMix(mix: Mix): Promise<void> {
  const load = carried
  endDrag()
  if (!load) return
  const songs = await load.songs()
  if (songs.length === 0) return
  for (const s of songs) {
    const error = await addToMix(mix.uri, s.uri)
    if (error) return say(error)
  }
  say(songs.length === 1 ? `${songs[0]!.name} added to ${mix.name}` : `${songs.length} songs added to ${mix.name}`)
}

/** Props for a mix that takes drops: lights up while something is held over it. */
export function mixDropTarget(mix: Mix) {
  return {
    ondragover: (e: DragEvent) => {
      if (!carrying() || !mix.editable) return
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
      drag.over = mix.uri
    },
    ondragleave: () => {
      if (drag.over === mix.uri) drag.over = null
    },
    ondrop: (e: DragEvent) => {
      if (!carrying() || !mix.editable) return
      e.preventDefault()
      void dropOnMix(mix)
    },
  }
}

/** Drag a whole record (from the crate or the sidebar): its songs are read when it is dropped. */
export function dragRecord(e: DragEvent, a: Album): void {
  startDrag(e, {
    label: a.name,
    links: [`https://open.spotify.com/album/${a.id}`],
    songs: async () => {
      const r = await tracksFor('album', a.id)
      if (!r.ok) {
        say(r.error)
        return []
      }
      return r.value.tracks.map((t) => ({ uri: t.uri, name: t.name, artist: t.artist, artistId: t.artistId, ms: t.ms, image: a.thumb ?? a.image, albumUri: a.uri }))
    },
  })
}
