// nibify's own queue. Spotify's queue can only be added to (no reordering, no removing), so nibify keeps the
// list itself and hands Spotify one song at a time, shortly before the current song ends. Spotify then plays it
// without a gap and goes back to the album or mix afterwards, as with its own queue. The song already handed
// over is fixed: it can't be moved, removed or jumped ahead of. See docs/adr/0002.

export interface QueueItem {
  uri: string
  name: string
  artist: string
  ms: number
  image: string | null
  albumUri: string | null
}

/** A queued song. `key` tells two copies of the same song apart. */
export type QueueEntry = QueueItem & { key: string }

export interface QueueSnapshot {
  items: QueueEntry[]
}

let counter = 0
const keyed = (item: QueueItem): QueueEntry => ({ ...item, key: `${Date.now().toString(36)}-${(counter++).toString(36)}` })

function isEntry(v: unknown): v is QueueEntry {
  const e = v as Partial<QueueEntry> | null
  return !!e && typeof e.uri === 'string' && typeof e.name === 'string' && typeof e.key === 'string'
}

export class Queue {
  items: QueueEntry[] = []
  /** the first song, once handed to Spotify (it's on its way) */
  handed: QueueEntry | null = null

  static restore(snapshot: unknown): Queue {
    const q = new Queue()
    const s = snapshot as Partial<QueueSnapshot> | null
    if (s && Array.isArray(s.items)) q.items = s.items.filter(isEntry)
    return q
  }

  snapshot(): QueueSnapshot {
    return { items: this.items }
  }

  /** where songs that may still move start: after the one on its way, if any */
  private get free(): number {
    return this.handed ? 1 : 0
  }

  add(items: QueueItem[]): void {
    this.items = [...this.items, ...items.map(keyed)]
  }

  playNext(items: QueueItem[]): void {
    this.items = [...this.items.slice(0, this.free), ...items.map(keyed), ...this.items.slice(this.free)]
  }

  move(from: number, to: number): void {
    if (from < this.free || from >= this.items.length) return
    const target = Math.max(this.free, Math.min(to, this.items.length - 1))
    const list = [...this.items]
    const [it] = list.splice(from, 1)
    list.splice(target, 0, it!)
    this.items = list
  }

  remove(index: number): void {
    if (index < this.free || index >= this.items.length) return
    this.items = this.items.filter((_, i) => i !== index)
  }

  clear(): void {
    this.items = this.items.slice(0, this.free)
  }

  /** The song to hand Spotify now, if there is one and none is on its way yet. */
  handOff(): QueueEntry | null {
    if (this.handed || this.items.length === 0) return null
    this.handed = this.items[0]!
    return this.handed
  }

  /** Play a song from further down now: the ones before it leave the queue, and it is handed over. */
  jumpTo(index: number): QueueEntry | null {
    if (this.handed || index < 0 || index >= this.items.length) return null
    this.items = this.items.slice(index)
    return this.handOff()
  }

  /** A song began playing. If it's the first in the queue, it has left the queue (it's playing now). */
  started(uri: string): boolean {
    if (this.items[0]?.uri !== uri) return false
    this.items = this.items.slice(1)
    this.handed = null
    return true
  }
}
