// Ported from nibify-old (test/light.test.ts), unchanged.
import { describe, expect, it } from 'vitest'
import { BRASS, KEYS, NO_ISLAND, coverColour, glowFor, hourOf, lightAt, phase } from '../src/lib/light'

describe('the time of day: phase', () => {
  it.each([
    [0, 'night'],
    [4.75, 'night'],
    [5, 'dawn'],
    [7.9, 'dawn'],
    [8, 'morning'],
    [11, 'daylight'],
    [16.4, 'daylight'],
    [16.5, 'golden hour'],
    [19.5, 'evening lamp'],
    [21.9, 'evening lamp'],
    [22, 'night'],
    [23.99, 'night'],
  ])('%s h is %s', (h, name) => {
    expect(phase(h)).toBe(name)
  })
})

describe('the time of day: the light', () => {
  it("1 p.m. is the draft's daylight (app.css's static defaults)", () => {
    expect(lightAt(13)).toEqual({ bg: '#292420', gx: '42.5%', gy: '-10%', glow: 'rgba(255,238,215,0.16)', phase: 'daylight' })
  })

  it('lands exactly on each key', () => {
    for (const [h, , gx, gy, rgb, a] of KEYS.slice(0, -1)) {
      const l = lightAt(h)
      expect(l.gx).toBe(`${gx}%`)
      expect(l.gy).toBe(`${gy}%`)
      expect(l.glow).toBe(`rgba(${rgb.join(',')},${a})`)
    }
  })

  it('night is the dark ground with the lamp low in the corner; noon the light ground', () => {
    expect(lightAt(2).bg).toBe('#0f0d0c')
    expect(lightAt(2).gx).toBe('80%')
    expect(lightAt(2).gy).toBe('88%')
    const noon = lightAt(12).bg
    const lum = (h: string): number => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0)
    expect(lum(noon)).toBeGreaterThan(lum(lightAt(2).bg))
    expect(lum(noon)).toBeGreaterThan(lum(lightAt(20).bg))
  })

  it('moves smoothly between keys (golden hour reddens toward 18:30)', () => {
    const a = lightAt(17)
    const b = lightAt(18)
    expect(parseFloat(a.gx)).toBeGreaterThan(parseFloat(b.gx))
    expect(a.glow).not.toBe(b.glow)
    expect(lightAt(18.5).glow).toBe('rgba(255,150,70,0.28)')
  })

  it('wraps round midnight without a jump', () => {
    expect(lightAt(23.99)).toEqual({ ...lightAt(0), phase: 'night' })
  })

  it('out-of-range hours are taken round the clock', () => {
    expect(lightAt(24)).toEqual(lightAt(0))
    expect(lightAt(-1)).toEqual(lightAt(23))
    expect(lightAt(Number.NaN)).toEqual(lightAt(0))
  })
})

describe('hourOf', () => {
  it('is the local clock as hours, to the minute', () => {
    expect(hourOf(new Date(2026, 11, 10, 13, 0))).toBe(13)
    expect(hourOf(new Date(2026, 11, 10, 18, 30, 59))).toBe(18.5)
    expect(hourOf(new Date(2026, 11, 10, 0, 6))).toBeCloseTo(0.1)
  })
})

describe("the record's glow", () => {
  it('takes the main colour of the playing cover', () => {
    expect(glowFor({ playing: true, palette: ['#111111', '#b23428', '#eeeeee'] })).toEqual({ amb: '#b23428', isle: NO_ISLAND })
  })
  it('is warm brass with nothing playing', () => {
    expect(glowFor({ playing: false, palette: ['#111111', '#b23428', '#eeeeee'] }).amb).toBe(BRASS)
    expect(BRASS).toBe('#a8521f')
  })
  it('is warm brass when the cover gives no colours', () => {
    expect(glowFor({ playing: true, palette: null }).amb).toBe(BRASS)
  })
  it("the corner takes the record's island, only while it plays", () => {
    expect(glowFor({ playing: true, palette: null, island: '#3f8796' }).isle).toBe('#3f8796')
    expect(glowFor({ playing: false, palette: null, island: '#3f8796' }).isle).toBe(NO_ISLAND)
    expect(NO_ISLAND).toBe('#0000')
  })
  it('"always warm brass": no record colour, no island', () => {
    expect(glowFor({ playing: true, palette: ['#111111', '#b23428', '#eeeeee'], island: '#3f8796', brass: true })).toEqual({ amb: BRASS, isle: NO_ISLAND })
  })
})

describe("the playing record's own colour (its border and glow in the grid)", () => {
  it("is the cover's, even when the room is always warm brass", () => {
    expect(coverColour(['#111111', '#b23428', '#eeeeee'])).toBe('#b23428')
  })
  it('is warm brass when the cover gives no colours', () => {
    expect(coverColour(null)).toBe(BRASS)
  })
})
