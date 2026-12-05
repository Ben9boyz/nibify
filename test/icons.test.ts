import { describe, expect, it } from 'vitest'
import { ICONS, iconParts } from '../src/renderer/src/lib/icons'

// the draft's IC set (niben music draft 6), plus nibify's own back / forward / mute
const DRAFT = ['play', 'pause', 'next', 'prev', 'shuffle', 'repeat', 'queue', 'plus', 'x', 'search', 'vol', 'burn', 'check', 'compass', 'crate', 'cdic', 'person', 'link', 'trash', 'dots', 'lock', 'open', 'expand']

describe('icons', () => {
  it("has every icon in the draft's set", () => {
    for (const name of DRAFT) expect(ICONS, name).toHaveProperty(name)
    for (const name of ['back', 'forward', 'mute']) expect(ICONS, name).toHaveProperty(name)
  })

  it('keeps the draft drawings as they are (24-unit grid)', () => {
    expect(ICONS.play).toBe('<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>')
    expect(ICONS.queue).toBe(
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h12M4 12h12M4 18h8"/><path d="M17 15v6l4-3z" fill="currentColor"/></svg>',
    )
    for (const svg of Object.values(ICONS)) expect(svg).toMatch(/^<svg viewBox="0 0 24 24"[^>]*>.*<\/svg>$/)
  })

  it('splits a drawing into the svg attributes and its shapes', () => {
    const p = iconParts('lock')
    expect(p.attrs).toEqual({ viewBox: '0 0 24 24' })
    expect(p.shapes).toEqual([
      { tag: 'rect', attrs: { x: '5', y: '10.5', width: '14', height: '10', rx: '2', fill: 'currentColor' } },
      { tag: 'path', attrs: { d: 'M8 10.5V8a4 4 0 0 1 8 0v2.5', stroke: 'currentColor', 'stroke-width': '2.2', fill: 'none' } },
    ])
  })

  it('splits every icon into known shapes only', () => {
    for (const name of Object.keys(ICONS) as (keyof typeof ICONS)[]) {
      const p = iconParts(name)
      expect(p.shapes.length, name).toBeGreaterThan(0)
      for (const s of p.shapes) expect(['path', 'rect', 'circle'], name).toContain(s.tag)
    }
  })
})
