// Picking several songs in a list, the way Spotify (and every file browser) does: a click picks one,
// Ctrl / Cmd-click adds or takes away one, Shift-click picks the run from the last click to here.

export interface ClickKeys {
  /** Ctrl (Windows) / Cmd (Mac) */
  toggle?: boolean
  /** Shift */
  range?: boolean
}

export class Selection {
  indices = new Set<number>()
  /** where the last plain or Ctrl click was: the start of a Shift run */
  private anchor: number | null = null

  get size(): number {
    return this.indices.size
  }

  has(i: number): boolean {
    return this.indices.has(i)
  }

  click(i: number, keys: ClickKeys = {}): void {
    if (keys.range && this.anchor !== null) {
      const [lo, hi] = this.anchor < i ? [this.anchor, i] : [i, this.anchor]
      const run = Array.from({ length: hi - lo + 1 }, (_, k) => lo + k)
      this.indices = new Set(keys.toggle ? [...this.indices, ...run] : run)
      return
    }
    if (keys.toggle) {
      const next = new Set(this.indices)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      this.indices = next
    } else this.indices = new Set([i])
    this.anchor = i
  }

  /** A press that may become a drag: on a picked song it keeps the whole selection (to drag them all). */
  press(i: number): void {
    if (!this.indices.has(i)) this.click(i)
  }

  clear(): void {
    this.indices = new Set()
    this.anchor = null
  }

  /** the picked items of `list`, in list order */
  pick<T>(list: readonly T[]): T[] {
    return list.filter((_, i) => this.indices.has(i))
  }
}
