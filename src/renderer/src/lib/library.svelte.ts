// The saved albums, loaded once per login, and each album's songs, fetched when it is first opened.
import type { Album, AlbumTracks, ErrorCode, Result } from '@shared/types'

export const library = $state({
  albums: null as Album[] | null,
  error: null as string | null,
  code: null as ErrorCode | null,
})

// a plain cache of requests, not state anything renders from
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const tracks = new Map<string, Promise<Result<AlbumTracks>>>()

export async function loadLibrary(): Promise<void> {
  library.error = null
  library.code = null
  const r = await window.nibify.albums()
  if (r.ok) library.albums = r.value
  else {
    library.error = r.error
    library.code = r.code
  }
}

export const albumById = (id: string): Album | undefined => library.albums?.find((a) => a.id === id)
export const albumByUri = (uri: string): Album | undefined => library.albums?.find((a) => a.uri === uri)

/** An album's songs. Only complete answers are kept, so a failed or partial load is asked for again. */
export function tracksFor(albumId: string): Promise<Result<AlbumTracks>> {
  const known = tracks.get(albumId)
  if (known) return known
  const p = window.nibify.albumTracks(albumId).then((r) => {
    if (!r.ok || !r.value.complete) tracks.delete(albumId)
    return r
  })
  tracks.set(albumId, p)
  return p
}

/** Save or remove an album. Removing shows at once; a saved album appears when the library has been read again. */
export async function setAlbumSaved(albumUri: string, saved: boolean): Promise<string | null> {
  const before = library.albums
  if (!saved && before) library.albums = before.filter((a) => a.uri !== albumUri)
  const r = await window.nibify.setAlbumSaved(albumUri, saved)
  if (!r.ok) {
    library.albums = before
    return r.error
  }
  if (saved) await loadLibrary()
  return null
}

export function forgetLibrary(): void {
  library.albums = null
  library.error = null
  library.code = null
  tracks.clear()
}
