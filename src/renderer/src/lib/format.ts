import { fileUnder } from '@shared/filing'
import type { Album } from '@shared/types'

/** 3:07 */
export function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 43 min, 1 h 12 min */
export function runtime(ms: number): string {
  const min = Math.round(ms / 60000)
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
}

/** '71 */
export const shortYear = (year: string): string => (year.length === 4 ? `’${year.slice(2)}` : year)

/** The letter a record is filed under in the crate: the artist, without a leading "The"; digits and symbols go under #. */
export function crateLetter(artist: string): string {
  const first = fileUnder(artist).charAt(0).toLocaleUpperCase('en')
  return /\p{L}/u.test(first) ? first.normalize('NFD').charAt(0) : '#'
}

/** Spotify lists several artists joined with ", ": the first of them. (A name that itself holds ", " is cut
 *  short; with an artist id at hand, use that instead.) */
export const firstArtist = (artists: string): string => artists.split(', ')[0] ?? artists

/** The crate's dividers: the A–Z list grouped under one divider per letter. A letter never comes twice, even where
 *  the A–Z order and the letters disagree (Ø sorts among the O's, Æ among the A's): later ones join the first. */
export function fileIntoBins(albums: readonly Album[]): { letter: string; albums: Album[] }[] {
  const bins = new Map<string, Album[]>()
  for (const a of albums) {
    const letter = crateLetter(a.artist)
    bins.set(letter, [...(bins.get(letter) ?? []), a])
  }
  return [...bins].map(([letter, list]) => ({ letter, albums: list }))
}

/** When a song was added to a mix, the way Spotify says it: "today", "3 days ago", then "4 Jan 2025". */
export function dayAdded(unixSeconds: number, now: number = Date.now()): string {
  const days = Math.floor((now - unixSeconds * 1000) / 86_400_000)
  if (days < 1) return 'today'
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`
  return new Date(unixSeconds * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** What a few songs are called together: one by its name ("Song 4"), more by how many ("3 songs"). */
export const songsLabel = (songs: readonly { name: string }[]): string => (songs.length === 1 ? songs[0]!.name : `${songs.length} songs`)

/** `base`, or if a mix is already called that, "base (2)", "base (3)", …: a name none of `taken` has. */
export function freshName(base: string, taken: readonly string[]): string {
  const names = new Set(taken)
  if (!names.has(base)) return base
  let n = 2
  while (names.has(`${base} (${n})`)) n++
  return `${base} (${n})`
}
