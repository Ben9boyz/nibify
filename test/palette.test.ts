import { describe, expect, it } from 'vitest'
import { BLANK_RECORD, lightness, paletteFromPixels, tiltFor } from '../src/lib/palette'

// an image as RGBA bytes, from a list of [colour, how many pixels]
const img = (...parts: [[number, number, number, number?], number][]): Uint8ClampedArray => {
  const out: number[] = []
  for (const [[r, g, b, a = 255], n] of parts) for (let i = 0; i < n; i++) out.push(r, g, b, a)
  return new Uint8ClampedArray(out)
}
const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

describe('paletteFromPixels', () => {
  it('gives three colours as #rrggbb', () => {
    const p = paletteFromPixels(img([[200, 40, 40], 100]))
    expect(p).toHaveLength(3)
    for (const c of p) expect(c).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('a red cover makes a red record: deep, main and light', () => {
    const [v0, v1, v2] = paletteFromPixels(img([[200, 40, 40], 100]))
    const [r, g, b] = rgb(v1)
    expect(r).toBeGreaterThan(g! + 60)
    expect(r).toBeGreaterThan(b! + 60)
    expect(lightness(v0)).toBeLessThan(lightness(v1))
    expect(lightness(v2)).toBeGreaterThan(lightness(v1))
  })

  it('the third colour is light enough to read on the dark label', () => {
    for (const c of [[10, 10, 10], [30, 60, 200], [250, 250, 250]] as [number, number, number][]) {
      expect(lightness(paletteFromPixels(img([c, 50]))[2])).toBeGreaterThanOrEqual(0.7)
    }
  })

  it('takes the cover’s own colours, not just one', () => {
    // mostly navy with a yellow sun
    const p = paletteFromPixels(img([[20, 30, 110], 300], [[240, 210, 40], 80]))
    const yellowish = p.some((c) => { const [r, g, b] = rgb(c); return r! > 150 && g! > 130 && b! < g! - 60 })
    const bluish = p.some((c) => { const [r, , b] = rgb(c); return b! > r! + 30 })
    expect(yellowish && bluish).toBe(true)
  })

  it('ignores see-through pixels, and an empty cover gives the plain record', () => {
    expect(paletteFromPixels(img([[255, 0, 0, 0], 40]))).toEqual(BLANK_RECORD)
    expect(paletteFromPixels(new Uint8ClampedArray())).toEqual(BLANK_RECORD)
  })
})

describe('tiltFor', () => {
  const box = { left: 0, top: 0, width: 200, height: 100 }
  it('rests at the draft’s angle with no mouse, or flat when still', () => {
    expect(tiltFor(null, box, 10)).toEqual({ x: 7, y: -6, sheen: -30, live: false })
    expect(tiltFor({ x: 50, y: 50 }, box, 0)).toEqual({ x: 0, y: 0, sheen: -30, live: false })
  })
  it('follows the mouse by at most the given degrees', () => {
    expect(tiltFor({ x: 100, y: 50 }, box, 10)).toEqual({ x: 7, y: -6, sheen: -30, live: true })
    expect(tiltFor({ x: 200, y: 0 }, box, 10)).toEqual({ x: 17, y: 4, sheen: 15, live: true })
    expect(tiltFor({ x: -999, y: 999 }, box, 10)).toEqual({ x: -3, y: -16, sheen: -75, live: true })
  })
})

describe("the room's accent and the record", () => {
  it("follows the record's colour when it's clearly a colour (Beatopia's pink record), else the cover's own", async () => {
    const { accentOfRecord } = await import('../src/lib/coverColours');
    const tone = { main: '#f5f2ee', accent: '#c8a070', light: 0.88 };
    expect(accentOfRecord(tone, ['#5a2030', '#e070a0', '#f6d8e4'])!.accent).toBe('#e070a0');
    expect(accentOfRecord(tone, ['#202020', '#808080', '#e0e0e0'])!.accent).toBe('#c8a070');
    expect(accentOfRecord(null, ['#5a2030', '#e070a0', '#f6d8e4'])).toBeNull();
  });
});
