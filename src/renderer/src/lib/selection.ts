// Picking several songs in a list, the way Spotify (and every file browser) does: a click picks one,
// Ctrl / Cmd-click adds or takes away one, Shift-click picks the run from the last click to here.
// Songs are picked by key (which entry it is), not by place, so a move, a removal or a reload never leaves the
// wrong songs picked. Each call gets the list's keys as they are now.

export interface ClickKeys {
  /** Ctrl (Windows) / Cmd (Mac) */
  toggle?: boolean
  /** Shift */
  range?: boolean
}

export class Selection {
  private keys = new Set<string>()
  /** where the last plain or Ctrl click was: the start of a Shift run */
  private anchor: string | null = null

  has(key: string): boolean {
    return this.keys.has(key)
  }

  click(key: string, order: readonly string[], keys: ClickKeys = {}): void {
    const from = this.anchor === null ? -1 : order.indexOf(this.anchor)
    const to = order.indexOf(key)
    if (keys.range && from >= 0 && to >= 0) {
      const run = order.slice(Math.min(from, to), Math.max(from, to) + 1)
      this.keys = new Set(keys.toggle ? [...this.keys, ...run] : run)
      return
    }
    if (keys.toggle) {
      const next = new Set(this.keys)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      this.keys = next
    } else this.keys = new Set([key])
    this.anchor = key
  }

  /** A press that may become a drag: on a picked song it keeps the whole selection (to drag them all). */
  press(key: string, order: readonly string[]): void {
    if (!this.keys.has(key)) this.click(key, order)
  }

  clear(): void {
    this.keys = new Set()
    this.anchor = null
  }

  /** the picked items of `list`, in list order (a picked song no longer in the list is left out) */
  pick<T>(list: readonly T[], keyOf: (t: T) => string): T[] {
    return list.filter((t) => this.keys.has(keyOf(t)))
  }
}

/** Keys for a list's entries: the song's uri, and for a second copy of it "uri#2", and so on. A song keeps its key
 *  when it moves (unless it moves past another copy of itself). */
export function entryKeys(uris: readonly string[]): string[] {
  const seen = new Map<string, number>()
  return uris.map((u) => {
    const n = (seen.get(u) ?? 0) + 1
    seen.set(u, n)
    return n === 1 ? u : `${u}#${n}`
  })
}
