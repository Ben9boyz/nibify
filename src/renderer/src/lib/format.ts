import { fileUnder } from '@shared/filing'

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
