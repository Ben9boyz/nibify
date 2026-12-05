import { describe, expect, it } from 'vitest'
import { END_SLACK_MS, countsAsSkip, endLine, hasEnded, pickThree, upNext, type Report } from '../src/renderer/src/lib/ending'
import type { Album } from '@shared/types'

const BLUE = 'spotify:album:blue'
const song = (n: number) => `spotify:track:song${n}`
const report = (over: Partial<Report> = {}): Report => ({
  context: BLUE,
  track: song(6),
  paused: false,
  positionMs: 170_000,
  durationMs: 180_000,
  nextUris: [],
  repeat: 'off',
  at: 1000,
  ...over,
})
// Spotify's report once the last song has run out: paused, back at 0
const stopped = (over: Partial<Report> = {}): Report => report({ paused: true, positionMs: 0, at: 1000 + 10_000, ...over })

describe('hasEnded: the record ran out (end of context, paused at 0)', () => {
  it('the last song played to its end, then Spotify stops at 0', () => {
    expect(hasEnded(report(), stopped())).toBe(true)
  })

  it('also when Spotify has put the first song back on the platter', () => {
    expect(hasEnded(report(), stopped({ track: song(1) }))).toBe(true)
  })

  it('also when Spotify reports no song at all', () => {
    expect(hasEnded(report(), stopped({ track: null, context: null }))).toBe(true)
  })

  it('not when more songs are lined up (the record goes on, or a queued song is on its way)', () => {
    expect(hasEnded(report({ nextUris: [song(1)] }), stopped())).toBe(false)
  })

  it('not when it was paused by hand, nor when paused before the end and then put back to 0', () => {
    expect(hasEnded(report(), report({ paused: true, positionMs: 171_000, at: 2000 }))).toBe(false)
    expect(hasEnded(report({ at: 1000 }), stopped({ at: 1000 + 2000 }))).toBe(false)
  })

  it('not when it was paused already (nothing was playing to run out)', () => {
    expect(hasEnded(report({ paused: true }), stopped())).toBe(false)
    expect(hasEnded(null, stopped())).toBe(false)
  })

  it('not with repeat on', () => {
    expect(hasEnded(report({ repeat: 'context' }), stopped())).toBe(false)
    expect(hasEnded(report({ repeat: 'track' }), stopped())).toBe(false)
  })

  it('not when another record was started', () => {
    expect(hasEnded(report(), stopped({ context: 'spotify:album:other' }))).toBe(false)
  })

  it('reads the clock on from the last report: a song that ran out between reports counts', () => {
    // last word 50 s before the end, then nothing until it stopped
    expect(hasEnded(report({ positionMs: 130_000, at: 0 }), stopped({ at: 50_000 - END_SLACK_MS / 2 }))).toBe(true)
  })

  it('a song played on its own (no record around it) ends the same way', () => {
    expect(hasEnded(report({ context: null }), stopped({ context: null }))).toBe(true)
  })

  it('Next on the last song ends the record too', () => {
    expect(hasEnded(report({ positionMs: 20_000 }), stopped({ at: 1100 }), { skippedLast: true })).toBe(true)
  })
})

describe('countsAsSkip: Next before half the song', () => {
  it('counts before the halfway point, not after', () => {
    expect(countsAsSkip(30_000, 180_000)).toBe(true)
    expect(countsAsSkip(95_000, 180_000)).toBe(false)
  })
  it('a song of unknown length never counts', () => {
    expect(countsAsSkip(0, 0)).toBe(false)
  })
})

describe('endLine', () => {
  it('says how long it was, and that nothing was skipped', () => {
    expect(endLine({ title: 'Blue', byline: 'Joni Mitchell', ms: 36 * 60_000 + 20_000, skips: 0 })).toBe('Blue, Joni Mitchell. 36 minutes, start to finish with no skips.')
  })
  it('or how many songs were skipped', () => {
    expect(endLine({ title: 'Blue', byline: 'Joni Mitchell', ms: 36 * 60_000, skips: 2 })).toBe('Blue, Joni Mitchell. 36 minutes, 2 skipped.')
  })
  it('one minute is a minute; an unknown length is left out', () => {
    expect(endLine({ title: 'Short', byline: 'A', ms: 61_000, skips: 0 })).toBe('Short, A. 1 minute, start to finish with no skips.')
    expect(endLine({ title: 'Blue', byline: 'Joni Mitchell', ms: null, skips: 1 })).toBe('Blue, Joni Mitchell. 1 skipped.')
  })
})

const album = (id: string): Album => ({ id, uri: `spotify:album:${id}`, name: id, artist: 'A', artistId: null, year: '', image: null, thumb: null })

describe('pickThree: three other records from your library', () => {
  const lib = ['a', 'b', 'c', 'd', 'e', 'blue'].map(album)
  it('picks three, never the one that just ended, never the same one twice', () => {
    for (let seed = 0; seed < 50; seed++) {
      const picks = pickThree(lib, `spotify:album:blue`, seed)
      expect(picks).toHaveLength(3)
      expect(new Set(picks.map((p) => p.id)).size).toBe(3)
      expect(picks.some((p) => p.id === 'blue')).toBe(false)
    }
  })
  it('a library listing a record twice still gives three different ones', () => {
    const twice = [album('a'), album('a'), album('b'), album('c')]
    const picks = pickThree(twice, null, 3)
    expect(new Set(picks.map((p) => p.id)).size).toBe(picks.length)
    expect(picks).toHaveLength(3)
  })
  it('fewer when the library is small', () => {
    expect(pickThree([album('blue'), album('a')], 'spotify:album:blue', 1).map((p) => p.id)).toEqual(['a'])
    expect(pickThree([], null, 1)).toEqual([])
  })
  it('the same seed gives the same picks', () => {
    expect(pickThree(lib, null, 7)).toEqual(pickThree(lib, null, 7))
  })
})

describe('upNext: the bottom line of the listening view', () => {
  const q = { name: 'Queued', artist: 'Q', image: null }
  const s = { name: 'Song 5', artist: 'Joni', image: null }
  it('a queued song comes first', () => {
    expect(upNext(q, s)).toEqual({ kind: 'queue', song: q })
  })
  it('then the record’s next song', () => {
    expect(upNext(null, s)).toEqual({ kind: 'record', song: s })
  })
  it('else quiet', () => {
    expect(upNext(null, null)).toEqual({ kind: 'quiet', song: null })
  })
})
