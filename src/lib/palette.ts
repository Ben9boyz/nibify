// Ported from nibify-old (src/renderer/src/lib/palette.ts), unchanged.
// The record's colours, taken from its cover: --v0 (deep), --v1 (the main colour the vinyl is pressed in) and
// --v2 (light: the name round the label). As the draft takes them from an album's `pal`.
// Also the deck's tilt after the mouse (the draft's tilt()), kept here so it can be tested.

export type Palette = [string, string, string]

/** the record with no cover: the draft's colours when nothing plays */
export const BLANK_RECORD: Palette = ['#2a2420', '#3a332e', '#efe6d6']
/** nibify's own record (the logo's): black, with a brass label printed in dark ink */
export const NIBIFY_RECORD: Palette = ['#8a6a2e', '#d6a84e', '#1a1512']

type RGB = [number, number, number]

const hex = (c: RGB): string => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
const parse = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i]! - v) * t) as RGB

function hsl([r, g, b]: RGB): { s: number; l: number } {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  const l = (max + min) / 2
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1))
  return { s, l }
}

/** HSL lightness of a #rrggbb colour, 0–1 */
export const lightness = (h: string): number => hsl(parse(h)).l

const CREAM: RGB = [0xef, 0xe6, 0xd6]
const BLACK: RGB = [0x12, 0x0f, 0x0d]

/** move a colour toward `to` until its lightness reaches `target` (from the side it's on) */
function towards(c: RGB, to: RGB, target: number, above: boolean): RGB {
  let out = c
  for (let t = 0.1; t <= 1.0001 && (above ? hsl(out).l < target : hsl(out).l > target); t += 0.1) out = mix(c, to, t)
  return out
}

/**
 * Three colours from a cover's pixels (RGBA bytes, as a canvas gives them): the cover's strongest colours,
 * darkest first. The deep one is kept dark and the light one light enough to read on the dark label.
 */
export function paletteFromPixels(data: Uint8ClampedArray): Palette {
  // close colours share a bucket (4 bits a channel)
  const buckets = new Map<number, { sum: RGB; n: number }>()
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3]! < 128) continue
    const r = data[i]!
    const g = data[i + 1]!
    const b = data[i + 2]!
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bk = buckets.get(key) ?? { sum: [0, 0, 0], n: 0 }
    bk.sum[0] += r
    bk.sum[1] += g
    bk.sum[2] += b
    bk.n++
    buckets.set(key, bk)
  }
  if (!buckets.size) return [...BLANK_RECORD]

  // the most common colours, with lively ones counting for more than greys
  const ranked = [...buckets.values()]
    .map((bk) => {
      const c = bk.sum.map((v) => v / bk.n) as RGB
      return { c, score: bk.n * (0.35 + hsl(c).s) }
    })
    .sort((a, b) => b.score - a.score)

  // up to three that are clearly different from each other
  const far = (a: RGB, b: RGB): boolean => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 70
  const picked: RGB[] = []
  for (const { c } of ranked) {
    if (picked.every((p) => far(p, c))) picked.push(c)
    if (picked.length === 3) break
  }
  const main = picked[0]!
  // with one or two colours, the rest are the main one made deeper and lighter
  if (picked.length < 3) {
    const light = mix(main, CREAM, 0.6)
    const deep = mix(main, BLACK, 0.6)
    picked.push(...[deep, light].slice(0, 3 - picked.length))
  }
  picked.sort((a, b) => hsl(a).l - hsl(b).l)
  let [v0, v1, v2] = picked as [RGB, RGB, RGB]

  // the deep one dark, the main one neither black nor white, the light one readable on the label
  v0 = towards(v0, BLACK, 0.32, false)
  v1 = hsl(v1).l < 0.3 ? towards(v1, CREAM, 0.3, true) : hsl(v1).l > 0.72 ? towards(v1, BLACK, 0.72, false) : v1
  v2 = towards(v2, CREAM, 0.7, true)
  if (hsl(v0).l >= hsl(v1).l) v0 = mix(v1, BLACK, 0.5)
  if (hsl(v2).l <= hsl(v1).l) v2 = mix(v1, CREAM, 0.7)
  return [hex(v0), hex(v1), hex(v2)]
}

export interface Tilt {
  /** rotateX and rotateY of the rig, in degrees */
  x: number
  y: number
  /** where the sheen's light falls on the record, in degrees */
  sheen: number
  /** following the mouse (a quick transition) or settling back (a slow one) */
  live: boolean
}

/**
 * The deck leans after the mouse, at most `most` degrees each way, from the draft's resting lean (7°, −6°).
 * No mouse: the resting lean. `most` 0 (reduced motion, or "still"): flat, no lean at all.
 */
export function tiltFor(at: { x: number; y: number } | null, box: { left: number; top: number; width: number; height: number }, most: number): Tilt {
  if (!most) return { x: 0, y: 0, sheen: -30, live: false }
  if (!at || !box.width || !box.height) return { x: 7, y: -6, sheen: -30, live: false }
  const cl = (v: number): number => Math.max(-1, Math.min(1, v))
  const nx = cl(((at.x - box.left) / box.width - 0.5) * 2)
  const ny = cl(((at.y - box.top) / box.height - 0.5) * 2)
  const r = (v: number): number => Math.round(v * 100) / 100 + 0
  return { x: r(7 - ny * most), y: r(-6 + nx * most), sheen: r(-30 + nx * 45), live: true }
}
