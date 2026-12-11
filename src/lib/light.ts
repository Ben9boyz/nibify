// Ported from nibify-old (src/renderer/src/lib/light.ts), unchanged. The tokens it names are nibify.css's, prefixed --nib-.
// The room's light (the draft's applyLight() and setAmb()), as plain values so it can be tested; lib/light.svelte.ts
// puts them on the window.
//  - the time of day: the window's ground (--bg) and the light falling in (--glow, from --gx --gy) follow the real
//    clock through night, dawn, morning, daylight, golden hour and the evening lamp (the draft's KEYS)
//  - the record: a soft glow (--amb) takes the playing cover's colour, warm brass with nothing playing; once
//    records sit on islands, a second glow in the corner (--isle) takes the island's colour

import type { Palette } from './palette'

/** the glow with nothing playing */
export const BRASS = '#a8521f'
/** no island: the corner's glow is see-through */
export const NO_ISLAND = '#0000'

type RGB = [number, number, number]
/** [hour, dusk (0 day – 1 night), light x %, light y %, the light's colour, its strength] */
export type Key = [number, number, number, number, RGB, number]

/** the draft's light through the day, verbatim */
export const KEYS: readonly Key[] = [
  [0, 1, 80, 88, [255, 150, 60], 0.18],
  [5, 1, 80, 88, [255, 150, 60], 0.14],
  [7, 0.35, 6, 0, [255, 222, 160], 0.22],
  [10, 0.15, 30, -10, [255, 240, 220], 0.16],
  [16, 0.15, 55, -10, [255, 236, 210], 0.16],
  [18.5, 0.45, 0, 55, [255, 150, 70], 0.28],
  [20.5, 0.85, 86, 92, [255, 160, 72], 0.22],
  [23, 1, 80, 88, [255, 150, 60], 0.18],
  [24, 1, 80, 88, [255, 150, 60], 0.18],
]

export type Phase = 'night' | 'dawn' | 'morning' | 'daylight' | 'golden hour' | 'evening lamp'

export const phase = (h: number): Phase =>
  h < 5 ? 'night' : h < 8 ? 'dawn' : h < 11 ? 'morning' : h < 16.5 ? 'daylight' : h < 19.5 ? 'golden hour' : h < 22 ? 'evening lamp' : 'night'

/** the local clock as hours (13.5 is half past one), to the minute */
export const hourOf = (d: Date): number => d.getHours() + d.getMinutes() / 60
export const hourNow = (): number => hourOf(new Date())

export interface Light {
  /** the window's ground, #rrggbb */
  bg: string
  /** where the light falls in from */
  gx: string
  gy: string
  /** the light's colour and strength */
  glow: string
  phase: Phase
}

const DAY_GROUND: RGB = [0x2e, 0x28, 0x24]
const NIGHT_GROUND: RGB = [0x0f, 0x0d, 0x0c]
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const round = (v: number, places: number): number => Math.round(v * 10 ** places) / 10 ** places + 0
const hex = (c: number[]): string => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

/** the room's light at an hour of the day (taken round the clock) */
export function lightAt(hour: number): Light {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 0
  let i = 0
  while (KEYS[i + 1]![0] <= h && i < KEYS.length - 2) i++
  const A = KEYS[i]!
  const B = KEYS[i + 1]!
  const t = (h - A[0]) / (B[0] - A[0] || 1)
  const dusk = lerp(A[1], B[1], t)
  const rgb = A[4].map((v, k) => Math.round(lerp(v, B[4][k]!, t)))
  return {
    bg: hex(DAY_GROUND.map((v, k) => lerp(v, NIGHT_GROUND[k]!, dusk))),
    gx: `${round(lerp(A[2], B[2], t), 2)}%`,
    gy: `${round(lerp(A[3], B[3], t), 2)}%`,
    glow: `rgba(${rgb.join(',')},${round(lerp(A[5], B[5], t), 3)})`,
    phase: phase(h),
  }
}

/**
 * The record's glow. `palette`: the playing cover's colours (null: none read); `island`: the colour of the
 * island the record sits on, if any; `brass`: the "always warm brass" room light.
 */
export function glowFor(o: { playing: boolean; palette: Palette | null; island?: string | null; brass?: boolean }): { amb: string; isle: string } {
  if (!o.playing || o.brass) return { amb: BRASS, isle: NO_ISLAND }
  return { amb: o.palette?.[1] ?? BRASS, isle: o.island ?? NO_ISLAND }
}

/** The playing record's own colour, for marking it among the covers (its border and glow): the cover's, whatever the
 *  room's light; warm brass when the cover gives none. */
export const coverColour = (palette: Palette | null): string => palette?.[1] ?? BRASS
