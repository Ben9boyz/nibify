// Ported from nibify-old (test/ground.test.ts); a grey cover's accent changed (see below).
import { describe, expect, it } from 'vitest'
import { composite, contrast, type CoverTone, extremes, type Ground, groundFor, overCover, softened, toneFromPixels } from '../src/lib/ground'

// an image as RGBA bytes, from a list of [colour, how many pixels]
const img = (...parts: [[number, number, number, number?], number][]): Uint8ClampedArray => {
  const out: number[] = []
  for (const [[r, g, b, a = 255], n] of parts) for (let i = 0; i < n; i++) out.push(r, g, b, a)
  return new Uint8ClampedArray(out)
}
const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
/** HSL lightness, 0–1 */
const lightOf = (c: string): number => { const v = rgb(c); return (Math.max(...v) + Math.min(...v)) / 510 }
/** how far a colour is from grey (0 grey) */
const chroma = (c: string): number => { const v = rgb(c); return Math.max(...v) - Math.min(...v) }

// the user's three examples, and a colourful and a grey one
const RUMOURS = img([[236, 226, 204], 380], [[40, 36, 32], 120], [[150, 140, 128], 76]) // cream, a black-and-white photo
const AM = img([[12, 12, 12], 540], [[235, 235, 235], 36]) // black, a thin white logo
const MACHINE = img([[46, 26, 20], 420], [[170, 36, 30], 120], [[10, 8, 8], 36]) // dark brown, red
const BLUE = img([[30, 80, 200], 500], [[240, 210, 40], 76]) // bold blue, a yellow sun
const GREY = img([[128, 128, 128], 576])

const ground = (pixels: Uint8ClampedArray): Ground => groundFor(toneFromPixels(pixels))!

describe("a cover's tone: its main colour and how light it is overall", () => {
  it('a cream cover is light, a black one dark', () => {
    expect(toneFromPixels(RUMOURS)!.light).toBeGreaterThan(0.6)
    expect(toneFromPixels(AM)!.light).toBeLessThan(0.15)
  })
  it("the main colour is the one covering most of it: Machine's dark brown, not its red", () => {
    const [r, g, b] = rgb(toneFromPixels(MACHINE)!.main)
    expect(r! < 80 && r! > g! && g! >= b!).toBe(true)
  })
  it("the accent is the liveliest colour on it: Machine's red", () => {
    const [r, g, b] = rgb(toneFromPixels(MACHINE)!.accent)
    expect(r! > g! + 80 && r! > b! + 80).toBe(true)
  })
  it('see-through pixels count for nothing, and an empty cover has no tone', () => {
    expect(toneFromPixels(img([[255, 0, 0, 0], 40]))).toBeNull()
    expect(toneFromPixels(new Uint8ClampedArray())).toBeNull()
  })
})

describe('the ground a cover gives the room', () => {
  it('no cover, no ground: the clock lights the room', () => {
    expect(groundFor(null)).toBeNull()
  })

  it('Rumours (cream): a soft cream room with dark text', () => {
    const g = ground(RUMOURS)
    expect(g.scheme).toBe('light')
    expect(lightOf(g.ground)).toBeGreaterThan(0.8)
    const [r, , b] = rgb(g.ground)
    expect(r).toBeGreaterThan(b! + 8) // warm, not white
    expect(lightOf(g.ink)).toBeLessThan(0.2)
  })

  it('AM (black): a near-black room with white text', () => {
    const g = ground(AM)
    expect(g.scheme).toBe('dark')
    expect(lightOf(g.ground)).toBeLessThan(0.1)
    expect(chroma(g.ground)).toBeLessThan(8) // no colour made up
    expect(lightOf(g.ink)).toBeGreaterThan(0.85)
  })

  it('Machine (dark brown and red): near-black with a warm tint, light text', () => {
    const g = ground(MACHINE)
    expect(g.scheme).toBe('dark')
    expect(lightOf(g.ground)).toBeLessThan(0.14)
    const [r, , b] = rgb(g.ground)
    expect(r).toBeGreaterThan(b! + 6)
    expect(lightOf(g.ink)).toBeGreaterThan(0.85)
  })

  it('a bold blue cover: a deep blue room, clearly coloured', () => {
    const g = ground(BLUE)
    expect(g.scheme).toBe('dark')
    const [r, , b] = rgb(g.ground)
    expect(b).toBeGreaterThan(r! + 25)
    expect(lightOf(g.ground)).toBeGreaterThan(0.1)
    expect(lightOf(g.ground)).toBeLessThan(0.22)
  })

  // (changed from nibify-old, which gave a grey cover brass: the owner wants the accent to follow the record)
  it('a grey cover: a grey room, with a grey accent, near-white in a dark room and near-black in a light one', () => {
    const g = ground(GREY)
    expect(chroma(g.ground)).toBeLessThan(8)
    expect(chroma(g.accent)).toBeLessThan(8)
    expect(lightOf(ground(AM).accent)).toBeGreaterThan(0.8) // black and white cover, dark room
    expect(chroma(ground(AM).accent)).toBeLessThan(8)
    const light = ground(img([[235, 235, 235], 540], [[20, 20, 20], 36]))
    expect(light.scheme).toBe('light')
    expect(lightOf(light.accent)).toBeLessThan(0.25)
  })

  it('surfaces are tints of the ground, a step away from it', () => {
    for (const px of [RUMOURS, AM, MACHINE, BLUE, GREY]) {
      const g = ground(px)
      const step = Math.abs(lightOf(g.surface) - lightOf(g.ground))
      expect(step).toBeGreaterThan(0.02)
      expect(step).toBeLessThan(0.12)
    }
  })

  it("the room's darker patches (the page, the library) darken a dark room and lighten a light one", () => {
    expect(ground(AM).shade).toBe('#000000')
    expect(ground(RUMOURS).shade).toBe('#ffffff')
  })

  it('gives every colour as #rrggbb or rgba()', () => {
    const g = ground(BLUE)
    for (const k of ['ground', 'surface', 'raised', 'ink', 'muted', 'accent', 'onAccent', 'danger', 'strong', 'onStrong', 'shade'] as const) expect(g[k]).toMatch(/^#[0-9a-f]{6}$/)
    for (const k of ['line', 'glass', 'glass2'] as const) expect(g[k]).toMatch(/^rgba\(\d+, \d+, \d+, 0\.\d+\)$/)
  })
})

describe('contrast (WCAG AA) on every ground', () => {
  it('measures as WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
  })

  // light and dark, colourful and grey, and every lightness between
  const tones: CoverTone[] = []
  for (const main of ['#efe6d6', '#101010', '#2e1a14', '#1e50c8', '#808080', '#f0d228', '#2f9b5a', '#c81e78', '#ffffff', '#000000'])
    for (const light of [0, 0.2, 0.4, 0.55, 0.65, 0.8, 1]) tones.push({ main, light, accent: main })

  it.each(tones.map((t) => [t.main, t.light, t] as const))('%s at %s: text, muted text and the accent read on the ground and the surfaces', (_m, _l, tone) => {
    const g = groundFor(tone)!
    for (const back of [g.ground, g.surface, g.raised]) {
      expect(contrast(g.ink, back)).toBeGreaterThanOrEqual(7)
      expect(contrast(g.muted, back)).toBeGreaterThanOrEqual(4.5)
      // (a lively accent in a light room: 3:1, as bars and outlines need, so it keeps the record's colour)
      expect(contrast(g.accent, back)).toBeGreaterThanOrEqual(g.scheme === 'light' && chroma(g.accent) >= 8 ? 3 : 4.5)
    }
    // the ground as the window paints it: the record's glow (any colour, at its strength in this room) over it, and
    // no clock light
    expect(g.glow).toBe('0%')
    for (const amb of ['#000000', '#ffffff', '#ff0000', '#0000ff', '#a8521f', tone.main]) {
      const lit = composite(amb, parseFloat(g.amb) / 100, g.ground)
      expect(contrast(g.ink, lit)).toBeGreaterThanOrEqual(7)
      for (const c of [g.muted, g.danger]) expect(contrast(c, lit)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(g.accent, lit)).toBeGreaterThanOrEqual(g.scheme === 'light' && chroma(g.accent) >= 8 ? 3 : 4.5)
    }
    expect(contrast(g.muted, g.ground)).toBeGreaterThanOrEqual(5)
    expect(contrast(g.onStrong, g.strong)).toBeGreaterThanOrEqual(7)
    // text on the accent (a year sticker, the lock chip)
    expect(contrast(g.onAccent, g.accent)).toBeGreaterThanOrEqual(4.5)
    for (const back of [g.ground, g.surface, g.raised]) expect(contrast(g.danger, back)).toBeGreaterThanOrEqual(4.5)
    // the strong (Play) button stands out from the ground
    expect(contrast(g.strong, g.ground)).toBeGreaterThanOrEqual(3)
  })
})

describe('a cover drawn in thin strokes', () => {
  it("finds its colour though it's spread over many close shades, none a fair part alone (Beatopia's pinks)", async () => {
    const { toneFromPixels, groundFor } = await import('../src/lib/ground');
    const parts: [number[], number][] = [[[245, 242, 238], 470], [[225, 222, 215], 40], [[120, 110, 100], 20], [[60, 55, 50], 10],
      ...[[236, 160, 190], [220, 130, 170], [250, 180, 200], [210, 100, 150], [240, 140, 160], [200, 90, 120], [230, 170, 210], [245, 120, 140]].map((c) => [c, 4] as [number[], number])];
    const px: number[] = [];
    for (const [c, k] of parts) for (let i = 0; i < k; i++) px.push(c[0]!, c[1]!, c[2]!, 255);
    const accent = groundFor(toneFromPixels(new Uint8ClampedArray(px))!)!.accent;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16));
    // pink-red, not grey
    expect(r! - Math.max(g!, b!)).toBeGreaterThan(60);
  });

  it('takes the colour drawn all over it, not a small patch of a stronger one (Beatopia: its pink, not its red)', async () => {
    const { toneFromPixels, groundFor } = await import('../src/lib/ground');
    const parts: [number[], number][] = [[[245, 242, 238], 440], [[120, 110, 100], 20],
      ...[[236, 160, 190], [220, 130, 175], [250, 175, 205], [215, 115, 165], [240, 150, 195], [228, 140, 185]].map((c) => [c, 8] as [number[], number]),
      [[190, 20, 30], 20]];
    const px: number[] = [];
    for (const [c, k] of parts) for (let i = 0; i < k; i++) px.push(c[0]!, c[1]!, c[2]!, 255);
    const tone = toneFromPixels(new Uint8ClampedArray(px))!;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(tone.accent.slice(i, i + 2), 16));
    // pink: blue well above green (a red has neither)
    expect(b! - g!).toBeGreaterThan(30);
    expect(r! - g!).toBeGreaterThan(50);
    expect(groundFor(tone)!.accent).toBeTruthy();
  });
});

// the cover, blurred, shows through the room (nibify.css --nib-veil), so the ground behind the text is part cover
describe('over the blurred cover', () => {
  const covers = ['#ffffff', '#000000', '#ff2020', '#2040ff', '#ffe000', '#808080']
  for (const main of ['#efe6d6', '#101010', '#1e50c8', '#808080', '#f0d228'])
    for (const light of [0, 0.3, 0.59, 0.6, 1])
      it(`${main} at ${light}: quiet text reads wherever any cover shows through`, () => {
        const g = groundFor({ main, light, accent: main })!
        for (const a of covers)
          for (const b of covers) {
            const over = overCover(g, [a, b], 0.45)
            expect(over.veil).toBeGreaterThanOrEqual(0.45)
            for (const c of [a, b]) expect(contrast(over.muted, composite(g.ground, over.veil, c))).toBeGreaterThanOrEqual(4.5)
          }
      })

  it('changes nothing where it reads already', () => {
    const g = groundFor({ main: '#101010', light: 0, accent: '#101010' })!
    expect(overCover(g, ['#141414', '#000000'], 0.45)).toEqual({ muted: g.muted, veil: 0.45 })
  })

  it('takes the lightest and darkest of a picture, a speck aside', () => {
    const px = img([[255, 255, 255], 1], [[200, 200, 200], 99], [[20, 20, 20], 100])
    expect(extremes(px)).toEqual(['#c8c8c8', '#141414'])
  })

  it('softens a picture: a fine pattern is its average, a plain one stays', () => {
    const checks = new Uint8ClampedArray(24 * 24 * 4)
    for (let i = 0; i < 24 * 24; i++) checks.set(((i % 24) + Math.floor(i / 24)) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255], i * 4)
    const [light, dark] = extremes(softened(checks, 24))!
    for (const c of [light, dark]) expect(Math.abs(rgb(c)[0]! - 128)).toBeLessThan(16)
    expect(extremes(softened(img([[40, 80, 120], 576]), 24))).toEqual(['#285078', '#285078'])
  })
})
