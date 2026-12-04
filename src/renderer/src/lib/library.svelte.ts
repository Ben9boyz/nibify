// The saved albums and the mixes, loaded once per login, and each one's songs, fetched when it is first opened.
import type { Album, ErrorCode, Mix, Result, TrackList, TrackSource } from '@shared/types'

export const library = $state({
  albums: null as Album[] | null,
  mixes: null as Mix[] | null,
  error: null as string | null,
  code: null as ErrorCode | null,
})

// a plain cache of requests, not state anything renders from
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const tracks = new Map<string, Promise<Result<TrackList>>>()

export async function loadLibrary(): Promise<void> {
  library.error = null
  library.code = null
  const r = await window.nibify.library()
  if (r.ok) {
    library.albums = r.value.albums
    library.mixes = r.value.mixes
  } else {
    library.error = r.error
    library.code = r.code
  }
}

export const albumById = (id: string): Album | undefined => library.albums?.find((a) => a.id === id)
export const albumByUri = (uri: string): Album | undefined => library.albums?.find((a) => a.uri === uri)

export const mixById = (id: string): Mix | undefined => library.mixes?.find((m) => m.id === id)
export const mixByUri = (uri: string): Mix | undefined => library.mixes?.find((m) => m.uri === uri)
/** the mixes a song can be added to */
export const yourMixes = (): Mix[] => (library.mixes ?? []).filter((m) => m.editable)

/** An album's or a mix's songs. Only complete answers are kept, so a failed or partial load is asked for again. */
export function tracksFor(source: TrackSource, id: string): Promise<Result<TrackList>> {
  const key = `${source}:${id}`
  const known = tracks.get(key)
  if (known) return known
  const p = window.nibify.tracks(source, id).then((r) => {
    if (!r.ok || !r.value.complete) tracks.delete(key)
    return r
  })
  tracks.set(key, p)
  return p
}

/** A mix changed: its songs are read again next time. */
const forgetMix = (mixUri: string): void => void tracks.delete(`playlist:${mixUri.split(':')[2]}`)

/** Make a new, empty mix; returns it (once the library has been read again), or what went wrong. */
export async function createMix(name: string): Promise<Mix | string> {
  const r = await window.nibify.createMix(name)
  if (!r.ok) return r.error
  await loadLibrary()
  return mixByUri(r.value.uri) ?? { id: r.value.uri.split(':')[2] ?? '', uri: r.value.uri, name: r.value.name, owner: '', editable: true, image: null, thumb: null, count: 0 }
}

export async function renameMix(mix: Mix, name: string): Promise<string | null> {
  const r = await window.nibify.renameMix(mix.uri, name)
  if (!r.ok) return r.error
  const m = mixByUri(mix.uri)
  if (m) m.name = name
  return null
}

export async function addToMix(mix: Mix, trackUris: string[]): Promise<string | null> {
  for (const uri of trackUris) {
    const r = await window.nibify.addToMix(mix.uri, uri)
    if (!r.ok) return r.error
  }
  forgetMix(mix.uri)
  const m = mixByUri(mix.uri)
  if (m) m.count += trackUris.length
  return null
}

export async function removeFromMix(mix: Mix, trackUri: string): Promise<string | null> {
  const r = await window.nibify.removeFromMix(mix.uri, trackUri)
  forgetMix(mix.uri)
  return r.ok ? null : r.error
}

export async function moveInMix(mix: Mix, from: number, to: number): Promise<string | null> {
  const r = await window.nibify.moveInMix(mix.uri, from, to)
  forgetMix(mix.uri)
  return r.ok ? null : r.error
}

/** Save or remove an album. Removing shows at once; a saved album appears when the library has been read again.
 *  Returns what to tell the user if it didn't go as planned, else null. */
export async function setAlbumSaved(albumUri: string, saved: boolean): Promise<string | null> {
  const before = library.albums
  if (!saved && before) library.albums = before.filter((a) => a.uri !== albumUri)
  const r = await window.nibify.setAlbumSaved(albumUri, saved)
  if (!r.ok) {
    library.albums = before
    return r.error
  }
  if (!saved) return null
  await loadLibrary()
  // (Spotify can be slow to list a new album, or busy: then keep what we had rather than an empty shelf)
  if (!library.albums || (library.albums.length === 0 && before && before.length > 0)) {
    library.albums = before
    library.error = null
    return 'Saved. It will show up in your library in a moment.'
  }
  if (!library.albums.some((a) => a.uri === albumUri)) return 'Saved. It will show up in your library in a moment.'
  return null
}

export function forgetLibrary(): void {
  library.albums = null
  library.mixes = null
  library.error = null
  library.code = null
  tracks.clear()
}
