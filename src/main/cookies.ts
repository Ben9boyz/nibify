// The niben session lives in cookies (`niben_admin`, `niben_room`). The app is not a browser on niben.no,
// so the main process keeps them itself: one host, name → value, nothing more is needed.

export class CookieJar {
  private jar: Map<string, string>

  constructor(init: Record<string, string> = {}) {
    this.jar = new Map(Object.entries(init))
  }

  /** Takes in a response's Set-Cookie lines. Returns whether anything changed. */
  absorb(setCookies: readonly string[]): boolean {
    let changed = false
    for (const line of setCookies) {
      const [pair = '', ...attrs] = line.split(';')
      const eq = pair.indexOf('=')
      if (eq < 1) continue
      const name = pair.slice(0, eq).trim()
      const value = pair.slice(eq + 1).trim()
      if (isDeletion(value, attrs)) {
        changed = this.jar.delete(name) || changed
      } else if (this.jar.get(name) !== value) {
        this.jar.set(name, value)
        changed = true
      }
    }
    return changed
  }

  header(): string {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ')
  }

  has(name: string): boolean {
    return this.jar.has(name)
  }

  toJSON(): Record<string, string> {
    return Object.fromEntries(this.jar)
  }
}

function isDeletion(value: string, attrs: string[]): boolean {
  if (value === '' || value === 'deleted') return true
  for (const raw of attrs) {
    const [k = '', ...rest] = raw.split('=')
    const key = k.trim().toLowerCase()
    const v = rest.join('=').trim()
    if (key === 'max-age' && Number(v) <= 0) return true
    if (key === 'expires') {
      const t = Date.parse(v)
      if (!Number.isNaN(t) && t <= Date.now()) return true
    }
  }
  return false
}
