import { describe, expect, it } from 'vitest'
import { toSides, whereOnRecord } from '../src/renderer/src/lib/sides'

const t = (n: number, ms: number, disc = 1) => ({ uri: `spotify:track:${String(n).padStart(10, 'x')}${disc}`, name: `Song ${n}`, artist: 'A', artistId: null, album: null, albumUri: null, image: null, added: null, ms, n, disc })
const names = (sides: ReturnType<typeof toSides>) => sides.map((s) => `${s.label}:${s.tracks.map((x) => x.n).join(',')}`)

describe('toSides', () => {
  it('splits an album into Side A and Side B of about the same length', () => {
    const tracks = [t(1, 180), t(2, 180), t(3, 180), t(4, 180), t(5, 180), t(6, 180)]
    expect(names(toSides(tracks))).toEqual(['A:1,2,3', 'B:4,5,6'])
  })

  it('balances by running time, not by song count', () => {
    // one long song at the start: it gets a side nearly to itself
    const tracks = [t(1, 1200), t(2, 200), t(3, 200), t(4, 200), t(5, 200)]
    expect(names(toSides(tracks))).toEqual(['A:1', 'B:2,3,4,5'])
  })

  it('gives each disc of a double album its own two sides: A–B, then C–D', () => {
    const tracks = [t(1, 100), t(2, 100), t(1, 100, 2), t(2, 100, 2), t(3, 100, 2), t(4, 100, 2)]
    expect(names(toSides(tracks))).toEqual(['A:1', 'B:2', 'C:1,2', 'D:3,4'])
  })

  it('a single song is just Side A', () => {
    expect(names(toSides([t(1, 300)]))).toEqual(['A:1'])
  })

  it('nothing in, nothing out', () => {
    expect(toSides([])).toEqual([])
  })

  it('keeps the songs in album order even if they arrive shuffled', () => {
    const tracks = [t(2, 100), t(1, 100), t(4, 100), t(3, 100)]
    expect(names(toSides(tracks))).toEqual(['A:1,2', 'B:3,4'])
  })
})

describe('whereOnRecord', () => {
  const album = [t(1, 100_000), t(2, 200_000), t(3, 100_000), t(4, 100_000), t(5, 200_000), t(6, 100_000)]
  const sides = toSides(album)

  it("finds the side and the song's place on it, and what is left of the record", () => {
    const w = whereOnRecord(sides, album[1]!.uri, 50_000)!
    expect(w.side.label).toBe('A')
    expect(w.index).toBe(1)
    expect(w.count).toBe(3)
    // 150 s left of song 2, then songs 3–6 (500 s)
    expect(w.leftMs).toBe(650_000)
  })

  it('fills the side bar: songs done are full, the playing one in part, the rest empty', () => {
    const w = whereOnRecord(sides, album[1]!.uri, 50_000)!
    expect(w.segments.map((s) => s.fill)).toEqual([1, 0.25, 0])
    expect(w.segments.map((s) => s.share)).toEqual([0.25, 0.5, 0.25])
  })

  it('knows nothing about a song that is not on the record', () => {
    expect(whereOnRecord(sides, 'spotify:track:elsewhere00', 0)).toBeNull()
  })
})
