import { describe, expect, it } from 'vitest'
import { END_SLACK_MS, EndWatch, SKIP_WAIT_MS, afterEnd, countsAsSkip, endLine, hasEnded, pickThree, upNext, type Report } from '../src/renderer/src/lib/ending'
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
    expect(hasEnded(report({ positionMs: 20_000 }), stopped({ at: 1100 }), { skippedAt: 1050 })).toBe(true)
  })

  it('a skip long ago does not end it', () => {
    expect(hasEnded(report({ positionMs: 20_000 }), stopped({ at: 1100 + SKIP_WAIT_MS + 1 }), { skippedAt: 1050 })).toBe(false)
  })

  it('not long after the song should have ended (played elsewhere, the computer slept)', () => {
    // 10 s were left; the stop comes an hour later
    expect(hasEnded(report(), stopped({ at: 1000 + 3_600_000 }))).toBe(false)
    expect(hasEnded(report(), stopped({ at: 1000 + 10_000 + END_SLACK_MS + 1 }))).toBe(false)
  })

  it('a stop paused at the very end of the same song counts too', () => {
    expect(hasEnded(report(), stopped({ positionMs: 179_800 }))).toBe(true)
    expect(hasEnded(report(), stopped({ positionMs: 179_800, track: song(1) }))).toBe(false)
  })
})

const playing = (n: number, positionMs: number, at: number, over: Partial<Report> = {}) => report({ track: song(n), positionMs, at, nextUris: n < 6 ? [song(n + 1)] : [], ...over })

describe('EndWatch: watching Spotify for the end, counting skips', () => {
  it('compares against the last playing report, not an in-between paused one', () => {
    const w = new EndWatch()
    expect(w.report(playing(6, 170_000, 1000))).toBeNull()
    expect(w.report(report({ paused: true, positionMs: 175_000, at: 6000 }))).toBeNull()
    expect(w.report(stopped({ at: 11_000 }))?.context).toBe(BLUE)
  })

  it('ends once, then starts over: playing the same record again counts its skips afresh', () => {
    const w = new EndWatch()
    w.report(playing(1, 10_000, 0))
    w.nextPressed(0, 10_000, 180_000, { last: false, fromQueue: false })
    w.report(playing(6, 170_000, 1000))
    expect(w.report(stopped())?.skips).toBe(1)
    expect(w.report(stopped({ at: 12_000 }))).toBeNull()
    w.report(playing(1, 0, 20_000))
    expect(w.skips).toBe(0)
  })

  it('Next on the last song: an in-between report does not lose it', () => {
    const w = new EndWatch()
    w.report(playing(6, 20_000, 1000))
    w.nextPressed(1100, 20_000, 180_000, { last: true, fromQueue: false })
    expect(w.report(report({ positionMs: 20_100, at: 1200 }))).toBeNull()
    expect(w.report(stopped({ at: 1500 }))?.skips).toBe(1)
  })

  it('a refused Next takes its skip back', () => {
    const w = new EndWatch()
    w.report(playing(2, 10_000, 0))
    const undo = w.nextPressed(0, 10_000, 180_000, { last: false, fromQueue: false })
    expect(w.skips).toBe(1)
    undo()
    expect(w.skips).toBe(0)
  })

  it('skipping a song from the queue is not a skip on the record', () => {
    const w = new EndWatch()
    w.report(playing(2, 10_000, 0))
    w.nextPressed(0, 10_000, 180_000, { last: false, fromQueue: true })
    expect(w.skips).toBe(0)
  })

  it('losing the player (another device took over, no state) forgets the last report', () => {
    const w = new EndWatch()
    w.report(playing(6, 178_000, 1000))
    w.lost()
    expect(w.report(stopped({ at: 3000 }))).toBeNull()
  })
})

describe('afterEnd: what happens when it ran out', () => {
  it('something queued: carry on with it', () => {
    expect(afterEnd(BLUE, 1, 'intentional')).toEqual({ do: 'carry-on' })
  })
  it('a song on its own: a note', () => {
    expect(afterEnd(null, 0, 'intentional')).toEqual({ do: 'note', text: 'That was it. Nothing else is queued.' })
  })
  it('Free listening: a note', () => {
    expect(afterEnd('spotify:playlist:p1', 0, 'free')).toEqual({ do: 'note', text: 'That was the whole CD. Nothing plays next unless you choose it.' })
  })
  it('Intentional listening: the end page', () => {
    expect(afterEnd('spotify:album:a1', 0, 'intentional')).toEqual({ do: 'page', kind: 'record', source: 'album', id: 'a1' })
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
