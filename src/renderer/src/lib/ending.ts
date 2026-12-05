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

/** How close to its end the last song must have got for a stop at 0 to be the record ending, and how late after
 *  that the stop may still come. */
export const END_SLACK_MS = 4000
/** A stop paused this close to the end of the song (rather than back at 0) is the end as well. */
export const END_AT_MS = 1500
/** How long after Next on the last song a stop still counts as the record ending. */
export const SKIP_WAIT_MS = 10_000

/** Did the record (album or mix, or a song on its own: no context) just run out? `before` is the last report
 *  that had it playing. `skippedAt`: when Next was pressed on the last song, which ends the record as well. */
export function hasEnded(before: Report | null, now: Report, opts: { skippedAt?: number | null } = {}): boolean {
  if (!before || before.paused || !before.track) return false
  if (before.nextUris.length > 0 || before.repeat !== 'off') return false
  if (!now.paused) return false
  if (now.context && now.context !== before.context) return false
  const elapsed = now.at - before.at
  if (elapsed < 0) return false
  const skippedAt = opts.skippedAt ?? null
  if (skippedAt !== null && now.at - skippedAt <= SKIP_WAIT_MS && now.positionMs === 0) return true
  const remaining = before.durationMs - before.positionMs
  // (a stop long after the song should have ended is something else: played on another device, a sleep)
  if (before.durationMs <= 0 || elapsed > remaining + END_SLACK_MS) return false
  if (now.positionMs === 0) return elapsed >= remaining - END_SLACK_MS
  return now.track === before.track && now.positionMs >= before.durationMs - END_AT_MS
}

export interface Ended {
  context: string | null
  skips: number
}

/** The bookkeeping between Spotify's reports: the last one that had a song playing, the record playing and how
 *  many of its songs were skipped, and a Next pressed on the last song. */
export class EndWatch {
  private playing: Report | null = null
  private run = { context: null as string | null, skips: 0 }
  private skippedAt: number | null = null

  get skips(): number {
    return this.run.skips
  }

  /** A report from Spotify. Returns what ended, once, when the record ran out. */
  report(now: Report): Ended | null {
    if (this.skippedAt !== null && now.at - this.skippedAt > SKIP_WAIT_MS) this.skippedAt = null
    if (now.context && now.context !== this.run.context) this.run = { context: now.context, skips: 0 }
    if (hasEnded(this.playing, now, { skippedAt: this.skippedAt })) {
      const ended = { context: this.playing!.context, skips: this.run.skips }
      // (done: playing the same record again starts its count afresh)
      this.playing = null
      this.run = { context: null, skips: 0 }
      this.skippedAt = null
      return ended
    }
    if (!now.paused && now.track) {
      if (this.skippedAt !== null && now.track !== this.playing?.track) this.skippedAt = null // (it went on after all)
      this.playing = now
    }
    return null
  }

  /** Next was pressed. Returns the undo, for when Spotify refused it. */
  nextPressed(at: number, positionMs: number, durationMs: number, o: { last: boolean; fromQueue: boolean }): () => void {
    const run = this.run
    const skip = !o.fromQueue && countsAsSkip(positionMs, durationMs)
    if (skip) run.skips++
    if (o.last) this.skippedAt = at
    return () => {
      if (skip) run.skips = Math.max(0, run.skips - 1)
      if (o.last && this.skippedAt === at) this.skippedAt = null
    }
  }

  /** The player went away (another device took over, Spotify sent no state): what it said last no longer holds. */
  lost(): void {
    this.playing = null
    this.skippedAt = null
  }
}

export type AfterEnd = { do: 'carry-on' } | { do: 'note'; text: string } | { do: 'page'; kind: 'record' | 'CD'; source: 'album' | 'playlist'; id: string }

/** What follows when Spotify ran out: a queued song plays, a song on its own or Free listening get a note,
 *  Intentional listening gets the end page. */
export function afterEnd(context: string | null, queued: number, mode: 'free' | 'intentional'): AfterEnd {
  if (queued > 0) return { do: 'carry-on' }
  const [, type, id] = context?.split(':') ?? []
  if (!id || (type !== 'album' && type !== 'playlist')) return { do: 'note', text: 'That was it. Nothing else is queued.' }
  const kind = type === 'playlist' ? 'CD' : 'record'
  if (mode !== 'intentional') return { do: 'note', text: `That was the whole ${kind}. Nothing plays next unless you choose it.` }
  return { do: 'page', kind, source: type, id }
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
