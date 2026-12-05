// The window's look: the draft's tokens and base rules (app.css), its type bundled with the app, and no
// component left using a token that was taken out.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve('src/renderer/src')
const css = readFileSync(join(SRC, 'app.css'), 'utf8')
const fonts = readFileSync(join(SRC, 'fonts.css'), 'utf8')

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]))
}
const sources = files(SRC).filter((f) => /\.(svelte|css|ts)$/.test(f))
const all = sources.map((f) => readFileSync(f, 'utf8')).join('\n') + readFileSync(resolve('src/renderer/index.html'), 'utf8')

/** the value a token is given in a rule's body */
const token = (body: string, name: string): string | undefined => body.match(new RegExp(`${name}\\s*:\\s*([^;}]+)`))?.[1]?.trim()
const rule = (selector: string): string => {
  const at = css.indexOf(`${selector} {`)
  if (at < 0) throw new Error(`no ${selector} rule`)
  return css.slice(at, css.indexOf('\n}', at))
}

describe("the draft's tokens", () => {
  const root = rule(':root')
  it.each([
    ['--brass', '#d6a84e'],
    ['--cream', '#efe6d6'],
    ['--ink', '#f3ece1'],
    ['--muted', '#a89c8d'],
    ['--line', 'rgba(255, 240, 220, 0.1)'],
    ['--glass', 'rgba(255, 245, 230, 0.07)'],
    ['--glass2', 'rgba(255, 245, 230, 0.12)'],
  ])('%s is %s', (name, value) => {
    expect(token(root, name)).toBe(value)
  })

  it("has the room's light, with static defaults", () => {
    for (const name of ['--bg', '--glow', '--gx', '--gy', '--amb', '--isle']) expect(token(root, name), name).toBeTruthy()
  })

  it('every token a component reads is defined somewhere', () => {
    const used = new Set([...all.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]!))
    const defined = new Set([...all.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]!))
    // set from markup (style:--x={…}) or from code (style.setProperty('--x', …))
    for (const m of all.matchAll(/style:(--[\w-]+)/g)) defined.add(m[1]!)
    for (const m of all.matchAll(/setProperty\('(--[\w-]+)'/g)) defined.add(m[1]!)
    expect([...used].filter((t) => !defined.has(t))).toEqual([])
  })

  it("nothing uses nibify's old names", () => {
    for (const old of ['--ink-2', '--ink-3', '--card', '--bg-2', '--paper', '--paper-ink', '--brass-ink', '--serif', '--sans', '--vinyl'])
      expect(all, old).not.toMatch(new RegExp(`${old}(?![\\w-])`))
  })
})

describe('type', () => {
  it('Fraunces, Manrope and Permanent Marker come with the app', () => {
    const faces = [...fonts.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]!)
    const families = new Set(faces.map((f) => f.match(/font-family:\s*'([^']+)'/)?.[1]))
    expect([...families].sort()).toEqual(['Fraunces', 'Manrope', 'Permanent Marker'])
    expect(faces.some((f) => f.includes("'Fraunces'") && /font-style:\s*italic/.test(f))).toBe(true)
    for (const f of faces) {
      const url = f.match(/url\('([^']+)'\)/)?.[1]
      expect(url && existsSync(resolve(SRC, url)), url).toBe(true)
    }
  })

  it('nothing is fetched from Google', () => {
    expect(all).not.toMatch(/fonts\.(googleapis|gstatic)\.com/)
  })

  it('the interface is set in Manrope, 16px/1.5', () => {
    expect(rule('body')).toMatch(/font: 16px\/1\.5 'Manrope', system-ui, sans-serif/)
  })
})

describe('base rules', () => {
  it.each(['spin', 'pop', 'slide', 'slideup', 'slidein', 'shake', 'eq', 'drop', 'lid', 'flow', 'bob'])('@keyframes %s', (name) => {
    expect(css).toMatch(new RegExp(`@keyframes ${name} {`))
  })

  it.each(['.btn', '.btn.pri', '.btn.sm', '.btn:disabled', '.cb', '.cb.big', '.cb.sel', '.ib', '.ib.sm', 'kbd', '.toast', '.eq'])('%s', (selector) => {
    expect(() => rule(selector)).not.toThrow()
  })

  it('reduced motion turns animations and transitions off', () => {
    const at = css.indexOf('@media (prefers-reduced-motion: reduce)')
    expect(at).toBeGreaterThan(-1)
    const body = css.slice(at, css.indexOf('\n}', at))
    expect(body).toMatch(/animation-duration: 0\.001s !important/)
    expect(body).toMatch(/animation-iteration-count: 1 !important/)
    expect(body).toMatch(/transition: none !important/)
  })
})
