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
