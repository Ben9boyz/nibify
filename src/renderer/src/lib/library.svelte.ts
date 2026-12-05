// The saved albums and the mixes, loaded once per login, and each one's songs, fetched when it is first opened.
import type { Album, ErrorCode, Mix, Result, TrackList, TrackSource } from '@shared/types'
import { spotifyId } from '@shared/filing'

export const library = $state({
  albums: null as Album[] | null,
  mixes: null as Mix[] | null,
  /** mix uri → a number that goes up whenever its songs changed (an open mix page reads them again) */
  mixChanged: {} as Record<string, number>,
  error: null as string | null,
  code: null as ErrorCode | null,
  /** albums saved since login (by uri): Records flags them "new" until they're opened from there */
  fresh: [] as string[],
})

// plain caches of requests, not state anything renders from
/* eslint-disable svelte/prefer-svelte-reactivity */
const tracks = new Map<string, Promise<Result<TrackList>>>()
// albums and mixes search has shown, by id: their pages open from these when they aren't in the library
const foundAlbums = new Map<string, Album>()
const foundMixes = new Map<string, Mix>()

/** Search found these: their pages can open even though they aren't yours. */
export function rememberFound(albums: readonly Album[], mixes: readonly Mix[]): void {
  for (const a of albums) foundAlbums.set(a.id, a)
  for (const m of mixes) foundMixes.set(m.id, m)
}
/** An album search found (not necessarily in the library). */
export const foundAlbum = (id: string): Album | undefined => foundAlbums.get(id)
export const foundMix = (id: string): Mix | undefined => foundMixes.get(id)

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

/** A mix's songs changed: they are read again, by the next page to open it and by one that is open now. */
function mixChanged(mixUri: string): void {
  tracks.delete(`playlist:${spotifyId(mixUri)}`)
  library.mixChanged[mixUri] = (library.mixChanged[mixUri] ?? 0) + 1
}

const byName = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
const yoursFirst = (a: Mix, b: Mix): number => Number(b.editable) - Number(a.editable) || byName.compare(a.name, b.name)

/** Make a new, empty mix and put it in the library at once (Spotify can be slow to list it); returns it, or what
 *  went wrong. */
export async function createMix(name: string): Promise<Mix | string> {
  const r = await window.nibify.createMix(name)
  if (!r.ok) return r.error
  await loadLibrary()
  const listed = mixByUri(r.value.uri)
  if (listed) return listed
  const made: Mix = { id: spotifyId(r.value.uri), uri: r.value.uri, name: r.value.name, owner: '', editable: true, image: null, thumb: null, count: 0 }
  library.mixes = [...(library.mixes ?? []), made].sort(yoursFirst)
  return made
}

export async function renameMix(mixUri: string, name: string): Promise<string | null> {
  const r = await window.nibify.renameMix(mixUri, name)
  if (!r.ok) return r.error
  library.mixes = (library.mixes ?? []).map((m) => (m.uri === mixUri ? { ...m, name } : m)).sort(yoursFirst)
  return null
}

/** Put songs on a mix, one after another and in order (niben takes one at a time), stopping at the first refusal.
 *  The mix is read again once, at the end. Returns how many went on, and what went wrong (or null). */
export async function addSongsToMix(mixUri: string, uris: readonly string[], onEach?: (added: number) => void): Promise<{ added: number; error: string | null }> {
  let added = 0
  let error: string | null = null
  for (const uri of uris) {
    const r = await window.nibify.addToMix(mixUri, uri)
    if (!r.ok) {
      error = r.error
      break
    }
    added += 1
    onEach?.(added)
  }
  if (added === 0) return { added, error }
  mixChanged(mixUri)
  const m = mixByUri(mixUri)
  if (m) {
    m.count += added
    // a mix's cover is made by Spotify from its first songs: read the library again to pick it up
    if (!m.image) await loadLibrary()
  }
  return { added, error }
}

/** Take a song out (every copy of it, as Spotify does); `copies` is how many there were. */
export async function removeFromMix(mixUri: string, trackUri: string, copies: number): Promise<string | null> {
  const r = await window.nibify.removeFromMix(mixUri, trackUri)
  mixChanged(mixUri)
  if (!r.ok) return r.error
  const m = mixByUri(mixUri)
  if (m) m.count = Math.max(0, m.count - copies)
  return null
}

// moves go to Spotify one at a time, in order (each one's places assume the ones before it are done)
const moving = new Map<string, Promise<unknown>>()
/* eslint-enable svelte/prefer-svelte-reactivity */

/** Move a song (the page has already moved it). If Spotify refuses, the mix is read again, so the page shows what's
 *  really there rather than an older copy. */
export function moveInMix(mixUri: string, from: number, to: number): Promise<string | null> {
  const run = (moving.get(mixUri) ?? Promise.resolve()).then(async () => {
    const r = await window.nibify.moveInMix(mixUri, from, to)
    tracks.delete(`playlist:${spotifyId(mixUri)}`)
    if (r.ok) return null
    mixChanged(mixUri)
    return r.error
  })
  moving.set(mixUri, run)
  return run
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
  if (!saved) {
    seenFresh(albumUri)
    return null
  }
  if (!library.fresh.includes(albumUri)) library.fresh = [...library.fresh, albumUri]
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

/** A new album was looked at: it isn't new any more. */
export function seenFresh(albumUri: string): void {
  if (library.fresh.includes(albumUri)) library.fresh = library.fresh.filter((u) => u !== albumUri)
}

export function forgetLibrary(): void {
  library.albums = null
  library.mixes = null
  library.mixChanged = {}
  library.error = null
  library.code = null
  library.fresh = []
  tracks.clear()
  foundAlbums.clear()
  foundMixes.clear()
}
