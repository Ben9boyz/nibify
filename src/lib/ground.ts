// Ported from nibify-old (src/renderer/src/lib/ground.ts). One change: a grey cover's accent is grey, not brass. The tokens it names are nibify.css's, prefixed --nib-.
// The room takes the playing record's colour (#35): the window's whole ground, its surfaces, its text and its accent,
// picked from the cover. As plain values so it can be tested; lib/light.svelte.ts puts them on the window.
//  - toneFromPixels reads a cover: the colour covering most of it, its liveliest colour, and how light it is overall
//  - groundFor turns that into the room: a light cover gives a light room with dark text, a dark cover a near-black
//    room with light text, a colourful one a deep tint of its colour. Muted, so it never fights the cover, and every
//    text colour is checked against every surface it sits on (WCAG AA, the main text AAA), with the record's glow
//    over the ground as the window paints it

type RGB = [number, number, number]

/** what groundFor needs from a cover. `light`: how light the cover is overall, 0 (black) – 1 (white) */
export interface CoverTone {
  /** the colour covering most of the cover, #rrggbb */
  main: string
  /** its liveliest colour (the main one when it has none), #rrggbb */
  accent: string
  light: number
  /** picked by hand, as soft as it's meant to be: a cover's own is made livelier */
  calm?: boolean
}

/** the room's colours: the app.css tokens of the same meaning */
export interface Ground {
  /** light: dark text on a light room; dark: light text on a dark room (the window's color-scheme) */
  scheme: 'light' | 'dark'
  /** the window's ground (--room) */
  ground: string
  /** drawers and the corner card (--panel); menus and sheets, a step further (--raised) */
  surface: string
  raised: string
  /** text (--ink), quieter text (--muted), the accent (--brass), text on the accent (--on-brass) and problems (--danger) */
  ink: string
  muted: string
  accent: string
  onAccent: string
  danger: string
  /** the strong button (Play: --cream) and the text on it (--on-cream) */
  strong: string
  onStrong: string
  /** the room's darker patches, the page and the library, are a little of this over the ground (--shade): black in a
   *  dark room, white in a light one */
  shade: '#000000' | '#ffffff'
  /** hairlines and the glass of buttons and fields */
  line: string
  glass: string
  glass2: string
  /** how strongly the record's glow (--amb) and the clock's light (--glow) show on this ground (--amb-k, --glow-k):
   *  hardly, and not at all, so the text read on the ground as the window paints it */
  amb: string
  glow: string
}

/** a cover is a light one when it is this light overall */
const LIGHT_COVER = 0.6
/** a shade this coloured (chroma) counts toward its hue's part of a cover; shades within SAME_HUE degrees are one colour */
const COLOURED = 0.15
const SAME_HUE = 15
/** a colour covering less of a cover than this is a speck */
const MIN_SHARE = 0.02
/** the record's glow's strength over a record's room */
const AMB = 0.06

const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v))
const parse = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const hex = (c: RGB): string => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')

/** hue (degrees), chroma (0–1) and HSL lightness (0–1) */
function hcl([r, g, b]: RGB): { h: number; c: number; l: number } {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const c = max - min
  const l = (max + min) / 2
  let h = 0
  if (c > 0) h = max === R ? ((G - B) / c) % 6 : max === G ? (B - R) / c + 2 : (R - G) / c + 4
  return { h: (h * 60 + 360) % 360, c, l }
}

/** a colour from hue, chroma and lightness (the chroma is cut down where that lightness can't hold it) */
function fromHcl(h: number, c: number, l: number): string {
  const C = Math.min(c, 1 - Math.abs(2 * l - 1))
  const X = C * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - C / 2
  const [r, g, b] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X]
  return hex([(r + m) * 255, (g + m) * 255, (b + m) * 255])
}

/** WCAG relative luminance */
function luminance(h: string): number {
  const [r, g, b] = parse(h).map((v) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as RGB
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two #rrggbb colours, 1–21 */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** The cover's tone, from its pixels (RGBA bytes, as a canvas gives them). Null when nothing on it can be seen. */
export function toneFromPixels(data: Uint8ClampedArray): CoverTone | null {
  // close colours share a bucket (3 bits a channel: a soft gradient is still one colour)
  const buckets = new Map<number, { sum: RGB; n: number }>()
  let n = 0
  let light = 0
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3]! < 128) continue
    const r = data[i]!
    const g = data[i + 1]!
    const b = data[i + 2]!
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const bk = buckets.get(key) ?? { sum: [0, 0, 0], n: 0 }
    bk.sum[0] += r
    bk.sum[1] += g
    bk.sum[2] += b
    bk.n++
    buckets.set(key, bk)
    n++
    light += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  }
  if (!n) return null
  const colours = [...buckets.values()].map((bk) => ({ c: bk.sum.map((v) => v / bk.n) as RGB, n: bk.n }))
  const main = colours.reduce((a, b) => (b.n > a.n ? b : a)).c
  // the cover's colour: of its colours, the one with the most of it and the most saturated together (a speck doesn't
  // count, nor greys, near-black or near-white). A colour is all its close shades together (nibify): a cover drawn in
  // thin strokes (Beatopia's pinks) has its colour in many shades, none a fair part alone; and a small patch of a
  // stronger colour (its red) doesn't outweigh the colour drawn all over it
  const coloured = colours
    .map(({ c: rgb, n: k }) => ({ rgb, k, ...hcl(rgb) }))
    .filter((x) => x.l > 0.1 && x.l < 0.92 && x.c >= COLOURED)
  const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))
  let best: { score: number; rgb: RGB } | null = null
  for (const x of coloured) {
    const group = coloured.filter((y) => hueGap(x.h, y.h) <= SAME_HUE)
    const part = group.reduce((sum, y) => sum + y.k, 0)
    const share = part / n
    const strength = group.reduce((sum, y) => sum + y.c * y.k, 0) / part
    // (lively enough to be the room's colour at all, as before: strong, or a fair part of it)
    if (share < MIN_SHARE || strength * Math.min(1, share * 12) < 0.12) continue
    // (how much of the cover it is, times how saturated: a washed-out colour comes last, however much of it there is)
    const score = share * strength
    if (best && score <= best.score) continue
    // (its shades mixed, the stronger ones counting more)
    const rgb = [0, 1, 2].map((i) => group.reduce((sum, y) => sum + y.rgb[i]! * y.c * y.k, 0) / (strength * part)) as RGB
    best = { score, rgb }
  }
  return { main: hex(main), accent: best ? hex(best.rgb) : hex(main), light: light / n }
}

/** the lightness, from `from` toward `dir` (+1 lighter, −1 darker), at which hue `h` and chroma `c` reads on every
 *  colour in `on` by at least `min` */
function readable(h: number, c: number, from: number, dir: 1 | -1, on: string[], min: number): string {
  for (let l = from; l >= 0 && l <= 1; l += dir * 0.01) {
    const col = fromHcl(h, c, l)
    if (on.every((b) => contrast(col, b) >= min)) return col
  }
  return dir > 0 ? '#ffffff' : '#000000'
}

/** colour `top` at opacity `a` over `under`, as the window paints it */
export function composite(top: string, a: number, under: string): string {
  const [t, u] = [parse(top), parse(under)]
  return hex(u.map((v, i) => v + (t[i]! - v) * a) as RGB)
}

const rgba = (h: string, a: number): string => `rgba(${parse(h).join(', ')}, ${a})`

/** The room for a cover's tone. Null (no cover): the clock lights the room. */
export function groundFor(tone: CoverTone | null): Ground | null {
  if (!tone) return null
  const { h, c: mainC } = hcl(parse(tone.main))
  const acc = hcl(parse(tone.accent))
  const lightRoom = tone.light >= LIGHT_COVER
  // the ground: the cover's main colour, muted; as light or as dark as the cover is
  const c = Math.min(mainC * (lightRoom ? 0.7 : 0.6), lightRoom ? 0.14 : 0.16)
  const L = lightRoom
    ? 0.86 + 0.06 * clamp((tone.light - LIGHT_COVER) / 0.35)
    : 0.06 + 0.07 * clamp(tone.light / LIGHT_COVER) + 0.05 * clamp(mainC / 0.5)
  const ground = fromHcl(h, c, L)
  const surface = fromHcl(h, c, lightRoom ? Math.min(0.97, L + 0.05) : L + 0.05)
  const raised = fromHcl(h, c, lightRoom ? Math.min(0.985, L + 0.08) : L + 0.09)
  // (and the ground under the record's glow at its worst: black darkening a light room, white lightening a dark one)
  const backs = [ground, surface, raised, composite(lightRoom ? '#000000' : '#ffffff', AMB, ground)]
  // text: near-white or near-black, just touched by the colour
  const tc = Math.min(c, lightRoom ? 0.08 : 0.05)
  const ink = readable(h, tc, lightRoom ? 0.12 : 0.94, lightRoom ? -1 : 1, backs, 7)
  const muted = readable(h, Math.min(c, 0.06), lightRoom ? 0.4 : 0.66, lightRoom ? -1 : 1, backs, 5)
  // the accent: the cover's liveliest colour; a grey cover (black and white, say) has none, so its accent is grey too,
  // near-white in a dark room and near-black in a light one (nibify: nibify-old gave it brass)
  const lively = acc.c >= (tone.calm ? 0.04 : 0.15)
  const [ah, ac] = lively ? [acc.h, tone.calm ? acc.c : Math.max(0.45, Math.min(acc.c, 0.7))] : [h, 0]
  // (in a light room a lively accent starts from its own lightness and needs 3:1, as bars, outlines and buttons do: it
  // stays the record's colour (Beatopia's pink) rather than darkening to raspberry; the owner's choice)
  const from = lively ? (lightRoom ? clamp((acc.l - 0.42) / 0.33) * 0.33 + 0.42 : 0.6) : lightRoom ? 0.18 : 0.86
  // (whichever of near-black and near-white reads better on it)
  const onOf = (a: string) => [fromHcl(ah, 0.05, 0.1), fromHcl(ah, 0.05, 0.97)].reduce((x, y) => (contrast(y, a) > contrast(x, a) ? y : x))
  let accent = readable(ah, ac, from, lightRoom ? -1 : 1, backs, lively && lightRoom ? 3 : 5)
  // (and darker still, only as far as text on it needs: the lock chip, a year sticker)
  for (let l = from; lively && lightRoom && contrast(onOf(accent), accent) < 4.5 && l >= 0; l -= 0.01) {
    const a = fromHcl(ah, ac, l)
    if (backs.every((b) => contrast(a, b) >= 3)) accent = a
  }
  const onAccent = onOf(accent)
  const danger = readable(12, 0.55, lightRoom ? 0.42 : 0.66, lightRoom ? -1 : 1, backs, 5)
  const strong = fromHcl(h, tc, lightRoom ? 0.14 : 0.9)
  const onStrong = fromHcl(h, tc, lightRoom ? 0.95 : 0.1)
  return {
    scheme: lightRoom ? 'light' : 'dark',
    ground,
    surface,
    raised,
    ink,
    muted,
    accent,
    onAccent,
    danger,
    strong,
    onStrong,
    shade: lightRoom ? '#ffffff' : '#000000',
    line: rgba(ink, lightRoom ? 0.14 : 0.1),
    glass: rgba(ink, lightRoom ? 0.06 : 0.07),
    glass2: rgba(ink, lightRoom ? 0.11 : 0.12),
    amb: `${AMB * 100}%`,
    glow: '0%',
  }
}

/** quiet text reads on the room as painted by at least this */
const QUIET = 5.05
/** A small square picture (RGBA bytes, `size` wide) blurred about as much as the room's cover is: worked out from the
 *  pixels already read for the colours, as reading the blurred picture back off its canvas took 2 ms of a song change */
export function softened(data: Uint8ClampedArray, size: number): Uint8ClampedArray {
  const R = 3
  const out = new Uint8ClampedArray(data.length)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let [r, g, b, n] = [0, 0, 0, 0]
      for (let j = Math.max(0, y - R); j <= Math.min(size - 1, y + R); j++)
        for (let i = Math.max(0, x - R); i <= Math.min(size - 1, x + R); i++) {
          const at = (j * size + i) * 4
          r += data[at]!
          g += data[at + 1]!
          b += data[at + 2]!
          n++
        }
      out.set([r / n, g / n, b / n, 255], (y * size + x) * 4)
    }
  return out
}
/** the lightest and darkest of a picture (RGBA bytes), but for the odd speck: what text over it may meet */
export function extremes(data: Uint8ClampedArray): [string, string] | null {
  const px: { l: number; at: number }[] = []
  for (let i = 0; i + 3 < data.length; i += 4) px.push({ l: 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!, at: i })
  if (!px.length) return null
  px.sort((a, b) => a.l - b.l)
  const pick = (share: number) => {
    const { at } = px[Math.round((px.length - 1) * share)]!
    return hex([data[at]!, data[at + 1]!, data[at + 2]!])
  }
  return [pick(0.96), pick(0.04)]
}

/** The room with the cover, blurred, showing through it (`shows`: its lightest and darkest). The room's quiet text is
 *  picked for the room's own colours, and the cover lifts (or sinks) the ground behind it: so it moves toward the ink
 *  until it reads there, and where that isn't enough the room's colour veils the cover more than `veil` (0 to 1). */
export function overCover(g: Pick<Ground, 'ground' | 'ink' | 'muted'>, shows: readonly string[], veil: number): { muted: string; veil: number } {
  for (let v = veil; v < 0.95; v += 0.03) {
    const backs = shows.map((c) => composite(g.ground, v, c))
    for (let t = 0; t <= 0.6; t += 0.05) {
      const muted = composite(g.ink, t, g.muted)
      if (backs.every((b) => contrast(muted, b) >= QUIET)) return { muted, veil: v }
    }
  }
  return { muted: g.muted, veil: 0.95 }
}
