// When the record ends: the rules, kept apart from Svelte so they can be tested. Spotify never says "the album
// is over"; it stops. What it reports is the last song running out with nothing lined up after it, then the
// player paused back at 0. lib/ending.svelte.ts watches the reports and shows the end page.
import type { Album, RepeatMode } from '@shared/types'

/** One of Spotify's player reports, as much of it as the ending needs. */
export interface Report {
  /** the album or playlist playing (null: a song on its own, or nothing) */
  context: string | null
  track: string | null
  paused: boolean
  positionMs: number
  durationMs: number
  /** the songs Spotify has lined up next */
  nextUris: string[]
  repeat: RepeatMode
  /** performance.now() when it came */
  at: number
}

/** How close to its end the last song must have got for a stop at 0 to be the record ending. */
export const END_SLACK_MS = 4000

/** Did the record (album or mix, or a song on its own: no context) just run out? `before` is the report before `now`. `skippedLast`: Next was
 *  pressed on the last song, which ends the record as well. */
export function hasEnded(before: Report | null, now: Report, opts: { skippedLast?: boolean } = {}): boolean {
  if (!before || before.paused || !before.track) return false
  if (before.nextUris.length > 0 || before.repeat !== 'off') return false
  if (!now.paused || now.positionMs !== 0) return false
  if (now.context && now.context !== before.context) return false
  if (opts.skippedLast) return true
  const reached = before.positionMs + (now.at - before.at)
  return before.durationMs > 0 && reached >= before.durationMs - END_SLACK_MS
}

/** Next pressed before half the song counts as a skip. */
export const countsAsSkip = (positionMs: number, durationMs: number): boolean => durationMs > 0 && positionMs < durationMs / 2

/** "Blue, Joni Mitchell. 36 minutes, start to finish with no skips." */
export function endLine(o: { title: string; byline: string; ms: number | null; skips: number }): string {
  const min = o.ms === null ? null : Math.max(1, Math.round(o.ms / 60_000))
  const skips = o.skips > 0 ? `${o.skips} skipped` : 'start to finish with no skips'
  const how = min === null ? skips.charAt(0).toUpperCase() + skips.slice(1) : `${min} ${min === 1 ? 'minute' : 'minutes'}, ${skips}`
  return `${o.title}, ${o.byline}. ${how}.`
}

/** A small seeded random (mulberry32), so the picks don't change while the page is open. */
function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Three other records from the library to choose from: never the one that just ended, never one twice. */
export function pickThree(albums: readonly Album[], notUri: string | null, seed: number): Album[] {
  const seen = new Set<string>()
  const pool = albums.filter((a) => a.uri !== notUri && !seen.has(a.id) && seen.add(a.id))
  const rnd = random(seed)
  const picks: Album[] = []
  while (picks.length < 3 && pool.length > 0) picks.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]!)
  return picks
}

export interface Song {
  name: string
  artist: string
  image: string | null
}
/** What the listening view says comes next: the queue first, then the record's next song, else quiet. */
export type UpNext = { kind: 'queue' | 'record'; song: Song } | { kind: 'quiet'; song: null }

export function upNext(queued: Song | null, recordNext: Song | null): UpNext {
  if (queued) return { kind: 'queue', song: queued }
  if (recordNext) return { kind: 'record', song: recordNext }
  return { kind: 'quiet', song: null }
}
