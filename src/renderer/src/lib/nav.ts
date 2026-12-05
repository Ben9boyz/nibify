// Where you are in the app, and the trail behind and ahead of you (back / forward).
// Plain data so it can be saved and restored: nibify opens where you left it.

/** `now` is the listening view: the turntable, full window. `end` is the page shown when a record has played to its end. */
export type View =
  | { kind: 'records' }
  | { kind: 'mixes' }
  | { kind: 'artists' }
  | { kind: 'album'; id: string }
  | { kind: 'mix'; id: string }
  | { kind: 'artist'; id: string | null; name: string }
  | { kind: 'now' }
  | { kind: 'end' }
  | { kind: 'search' }

const KINDS = new Set(['records', 'mixes', 'artists', 'album', 'mix', 'artist', 'now', 'end', 'search'])
const LIMIT = 100

export type Shelf = 'records' | 'mixes' | 'artists'
export const SHELVES: { kind: Shelf; label: string }[] = [
  { kind: 'records', label: 'Records' },
  { kind: 'mixes', label: 'Mixes' },
  { kind: 'artists', label: 'Artists' },
]
/** The library shelf a view belongs to (an open album sits on Records; search shows the records beside it). */
export const shelfOf = (view: View): Shelf =>
  view.kind === 'album' || view.kind === 'now' || view.kind === 'end' || view.kind === 'search' ? 'records' : view.kind === 'artist' ? 'artists' : view.kind === 'mix' ? 'mixes' : view.kind

/** Views about a moment, not places to reopen in at launch (nothing is playing yet). */
export const isPassing = (view: View): boolean => view.kind === 'now' || view.kind === 'end'

export interface HistorySnapshot {
  stack: View[]
  at: number
}

export const sameView = (a: View, b: View): boolean => {
  if (a.kind !== b.kind) return false
  if (a.kind === 'album' && b.kind === 'album') return a.id === b.id
  if (a.kind === 'mix' && b.kind === 'mix') return a.id === b.id
  if (a.kind === 'artist' && b.kind === 'artist') return a.id === b.id && a.name === b.name
  return true
}

function isView(v: unknown): v is View {
  if (!v || typeof v !== 'object') return false
  const kind = (v as { kind?: unknown }).kind
  if (typeof kind !== 'string' || !KINDS.has(kind)) return false
  if (kind === 'album' || kind === 'mix') return typeof (v as { id?: unknown }).id === 'string'
  if (kind === 'artist') {
    const a = v as { id?: unknown; name?: unknown }
    return typeof a.name === 'string' && (a.id === null || typeof a.id === 'string')
  }
  return true
}

export class History {
  private stack: View[] = [{ kind: 'records' }]
  private at = 0

  static restore(snapshot: unknown): History {
    const h = new History()
    const s = snapshot as Partial<HistorySnapshot> | null
    if (s && Array.isArray(s.stack) && s.stack.length > 0 && s.stack.every(isView) && typeof s.at === 'number' && s.at >= 0 && s.at < s.stack.length) {
      h.stack = s.stack.slice()
      h.at = s.at
    }
    return h
  }

  get current(): View {
    return this.stack[this.at]!
  }
  get canBack(): boolean {
    return this.at > 0
  }
  get canForward(): boolean {
    return this.at < this.stack.length - 1
  }

  go(view: View): View {
    if (sameView(view, this.current)) return this.current
    this.stack = [...this.stack.slice(0, this.at + 1), view].slice(-LIMIT)
    this.at = this.stack.length - 1
    return view
  }

  back(): View {
    if (this.canBack) this.at--
    return this.current
  }

  forward(): View {
    if (this.canForward) this.at++
    return this.current
  }

  snapshot(): HistorySnapshot {
    return { stack: this.stack.slice(), at: this.at }
  }
}
