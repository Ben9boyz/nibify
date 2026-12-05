import { describe, expect, it } from 'vitest'
import type { Album, Mix, SearchResults, Track } from '../src/shared/types'
import { Latest, readRecent, recentKey, rememberSearch, shown } from '../src/renderer/src/lib/search'

const album = (id: string, name: string, artist: string, artistId: string | null = null): Album => ({ id, uri: `spotify:album:${id}`, name, artist, artistId, year: '2000', image: null, thumb: null })
const mix = (id: string, name: string): Mix => ({ id, uri: `spotify:playlist:${id}`, name, owner: 'Spotify', editable: false, image: null, thumb: null, count: 3 })
const song = (n: string, a: Album): Track => ({ uri: `spotify:track:${n}`, name: n, artist: a.artist, artistId: null, album: a.name, albumUri: a.uri, image: null, added: null, ms: 1000, n: 1, disc: 1 })

const blue = album('blue', 'Blue', 'Joni Mitchell', 'joni')
const train = album('train', 'Blue Train', 'John Coltrane')
const monday = mix('monday', 'Blue Monday')
const sunday = mix('sunday', 'Sunday')
const results: SearchResults = {
  query: 'blue',
  songs: [song('t1', train), song('b1', blue), song('b2', blue)],
  artists: [
    { id: 'nile', name: 'The Blue Nile', image: null },
    { id: 'joni', name: 'Joni Mitchell', image: null },
  ],
  albums: [blue, train],
  mixes: [monday, sunday],
}
const owned = { albums: [blue], mixes: [sunday] }
const none = { albums: [], mixes: [] }

describe('what search shows', () => {
  it('All: everything, with an artist whose name starts with the words as the top result ("The" left out)', () => {
    const s = shown(results, 'all', none)
    expect(s.top).toEqual({ kind: 'artist', artist: results.artists[0] })
    expect([s.songs.length, s.artists.length, s.albums.length, s.mixes.length]).toEqual([3, 2, 2, 2])
  })

  it('without such an artist, the first album is the top result, then the first song', () => {
    expect(shown({ ...results, query: 'train' }, 'all', none).top).toEqual({ kind: 'album', album: blue })
    expect(shown({ ...results, query: 'x', albums: [] }, 'all', none).top).toEqual({ kind: 'song', song: results.songs[0] })
    expect(shown({ ...results, query: 'x', albums: [], songs: [] }, 'all', none).top).toEqual({ kind: 'artist', artist: results.artists[0] })
    expect(shown({ query: 'x', songs: [], artists: [], albums: [], mixes: [] }, 'all', none).top).toBeNull()
  })

  it('a chip shows only its kind', () => {
    const s = shown(results, 'albums', none)
    expect(s.top).toBeNull()
    expect([s.songs.length, s.artists.length, s.albums.length, s.mixes.length]).toEqual([0, 0, 2, 0])
    expect(shown(results, 'songs', none).songs.length).toBe(3)
    expect(shown(results, 'artists', none).artists.length).toBe(2)
    expect(shown(results, 'mixes', none).mixes.length).toBe(2)
  })

  it('In my library: only what you own, songs from your albums, artists you have records by', () => {
    const s = shown(results, 'mine', owned)
    expect(s.albums).toEqual([blue])
    expect(s.mixes).toEqual([sunday])
    expect(s.songs.map((t) => t.name)).toEqual(['b1', 'b2'])
    expect(s.artists.map((a) => a.name)).toEqual(['Joni Mitchell'])
    expect(s.top).toEqual({ kind: 'album', album: blue })
  })

  it('marks what you own (by uri)', () => {
    const s = shown(results, 'all', owned)
    expect(s.owns(blue)).toBe(true)
    expect(s.owns(train)).toBe(false)
    expect(s.owns(sunday)).toBe(true)
    expect(s.owns(monday)).toBe(false)
  })
})

describe('recent searches', () => {
  it('newest first, no repeats (whatever the case), six kept, nothing under two letters', () => {
    let list: string[] = []
    for (const q of ['kiel', 'odd hagen', ' Kiel ', 'b', 'a1', 'a2', 'a3', 'a4', 'a5']) list = rememberSearch(list, q)
    expect(list).toEqual(['a5', 'a4', 'a3', 'a2', 'a1', 'Kiel'])
  })
})

describe('recent searches kept on this computer', () => {
  it('each login has its own list', () => {
    expect(recentKey('kari')).toBe('nibify:recent-searches:kari')
    expect(recentKey('ola')).not.toBe(recentKey('kari'))
  })

  it('reads back what was kept, without repeats or anything that is not a search', () => {
    expect(readRecent(JSON.stringify(['Kiel', 'odd', 'kiel', 3, null, 'x', 'a1', 'a2', 'a3', 'a4', 'a5']))).toEqual(['Kiel', 'odd', 'a1', 'a2', 'a3', 'a4'])
    expect(readRecent(null)).toEqual([])
    expect(readRecent('{oops')).toEqual([])
    expect(readRecent('{"a":1}')).toEqual([])
  })
})

describe('only the latest search counts', () => {
  it('an answer to an older search is dropped once a newer one started', async () => {
    const latest = new Latest()
    const shownNow: string[] = []
    const ask = async (q: string, ms: number): Promise<void> => {
      const turn = latest.begin()
      await new Promise((ok) => setTimeout(ok, ms))
      if (latest.current(turn)) shownNow.push(q)
    }
    await Promise.all([ask('bl', 30), ask('blue', 5)])
    expect(shownNow).toEqual(['blue'])
  })

  it('nothing counts after a stop (logging out, emptying the box)', async () => {
    const latest = new Latest()
    const turn = latest.begin()
    latest.stop()
    expect(latest.current(turn)).toBe(false)
  })
})
