import { describe, expect, it } from 'vitest'
import { clock, crateLetter, dayAdded, fileIntoBins, freshName, runtime, shortYear, songsLabel } from '../src/renderer/src/lib/format'

describe('format', () => {
  it('clock', () => {
    expect(clock(187000)).toBe('3:07')
    expect(clock(0)).toBe('0:00')
  })
  it('runtime', () => {
    expect(runtime(43 * 60000)).toBe('43 min')
    expect(runtime(72 * 60000)).toBe('1 h 12 min')
  })
  it('shortYear', () => {
    expect(shortYear('1971')).toBe('’71')
    expect(shortYear('')).toBe('')
  })
  it('files records under the artist, without "The", with accents folded and digits under #', () => {
    expect(crateLetter('The Beatles')).toBe('B')
    expect(crateLetter('Ólafur Arnalds')).toBe('O')
    expect(crateLetter('2Pac')).toBe('#')
    expect(crateLetter('æ')).toBe('Æ')
  })
})

describe('fileIntoBins', () => {
  const album = (artist: string, name = 'x') => ({ id: artist + name, uri: 'spotify:album:' + artist, name, artist, artistId: null, year: '', image: null, thumb: null })

  it('groups the A–Z list under one divider per letter, in order', () => {
    const bins = fileIntoBins([album('ABBA'), album('Aha'), album('Beatles')])
    expect(bins.map((b) => `${b.letter}:${b.albums.length}`)).toEqual(['A:2', 'B:1'])
  })

  it('never repeats a letter, even where the A–Z order and the letters disagree (Ø sorts among the O’s)', () => {
    const bins = fileIntoBins([album('Oasis'), album('Øystein Sevåg'), album('Orbital')])
    const letters = bins.map((b) => b.letter)
    expect(new Set(letters).size).toBe(letters.length)
    expect(bins.flatMap((b) => b.albums).length).toBe(3)
  })
})

describe('dayAdded', () => {
  const now = Date.parse('2026-12-04T12:00:00Z')
  it('says it like Spotify: today, yesterday, n days ago, then the date', () => {
    expect(dayAdded(now / 1000 - 3600, now)).toBe('today')
    expect(dayAdded(now / 1000 - 86400 * 1.2, now)).toBe('yesterday')
    expect(dayAdded(now / 1000 - 86400 * 3.5, now)).toBe('3 days ago')
    expect(dayAdded(Date.parse('2025-01-04T12:00:00Z') / 1000, now)).toBe('4 Jan 2025')
  })
})

describe('naming', () => {
  it('songsLabel: one song by its name, more by how many', () => {
    expect(songsLabel([{ name: 'Song 4' }])).toBe('Song 4')
    expect(songsLabel([{ name: 'a' }, { name: 'b' }, { name: 'c' }])).toBe('3 songs')
  })
  it('freshName: a name no mix has yet, numbered from (2)', () => {
    expect(freshName('Burned 5 Dec', ['Sunday'])).toBe('Burned 5 Dec')
    expect(freshName('Burned 5 Dec', ['Burned 5 Dec'])).toBe('Burned 5 Dec (2)')
    expect(freshName('Burned 5 Dec', ['Burned 5 Dec', 'Burned 5 Dec (2)'])).toBe('Burned 5 Dec (3)')
  })
})
