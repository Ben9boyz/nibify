// An album as a record: each disc gets two sides, cut where both sides run about equally long
// (that's where the lacquer would be cut). Double albums go on to Side C and D.
import type { Track } from '@shared/types'

export interface Side {
  label: string
  tracks: Track[]
  ms: number
}

export const totalMs = (tracks: readonly Track[]): number => tracks.reduce((sum, t) => sum + t.ms, 0)

export function toSides(tracks: readonly Track[]): Side[] {
  const ordered = [...tracks].sort((a, b) => a.disc - b.disc || a.n - b.n)
  const discs = new Map<number, Track[]>()
  for (const t of ordered) discs.set(t.disc, [...(discs.get(t.disc) ?? []), t])

  const sides: Track[][] = []
  for (const disc of discs.values()) {
    if (disc.length < 2) {
      sides.push(disc)
      continue
    }
    const total = totalMs(disc)
    let best = 1
    let bestGap = Infinity
    let run = 0
    for (let cut = 1; cut < disc.length; cut++) {
      run += disc[cut - 1]!.ms
      const gap = Math.abs(total - 2 * run)
      if (gap < bestGap) {
        bestGap = gap
        best = cut
      }
    }
    sides.push(disc.slice(0, best), disc.slice(best))
  }
  return sides.map((list, i) => ({ label: String.fromCharCode(65 + i), tracks: list, ms: totalMs(list) }))
}

export interface Segment {
  track: Track
  /** this song's share of the side's running time (0–1) */
  share: number
  /** how much of it has played (0–1) */
  fill: number
}

export interface PlaceOnRecord {
  side: Side
  /** the song's place on its side, from 0 */
  index: number
  count: number
  /** time left on the whole record, from here */
  leftMs: number
  segments: Segment[]
}

/** Where a playing song sits on its record, for the listening view's side bar and its "… left" line. */
export function whereOnRecord(sides: readonly Side[], uri: string, positionMs: number): PlaceOnRecord | null {
  const at = sides.findIndex((s) => s.tracks.some((t) => t.uri === uri))
  if (at < 0) return null
  const side = sides[at]!
  const index = side.tracks.findIndex((t) => t.uri === uri)
  const current = side.tracks[index]!
  const pos = Math.max(0, Math.min(positionMs, current.ms))
  const later = [...side.tracks.slice(index + 1), ...sides.slice(at + 1).flatMap((s) => s.tracks)]
  return {
    side,
    index,
    count: side.tracks.length,
    leftMs: current.ms - pos + totalMs(later),
    segments: side.tracks.map((track, i) => ({
      track,
      share: side.ms > 0 ? track.ms / side.ms : 0,
      fill: i < index ? 1 : i > index ? 0 : current.ms > 0 ? pos / current.ms : 0,
    })),
  }
}
