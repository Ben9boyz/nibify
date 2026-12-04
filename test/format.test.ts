import { describe, expect, it } from 'vitest'
import { clock, crateLetter, runtime, shortYear } from '../src/renderer/src/lib/format'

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
