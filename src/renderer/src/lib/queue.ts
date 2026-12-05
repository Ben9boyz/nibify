// The queue's rules. The list lives on the niben server (the same on every device); Spotify's own queue can only
// be added to, so it is handed one song at a time, shortly before the current song ends, and only once
// (myqueue_send). Spotify plays it without a gap, then goes back to the album or mix. The song already handed
// over is fixed: it can't be moved, removed or jumped ahead of. See docs/adr/0002.
import type { QueueItem } from '@shared/types'

/** A queued song. `key` tells two copies of the same song apart. */
export type QueueEntry = QueueItem & { key: string }

/** The song handed to Spotify: `after` is the song that was playing then, `at` when (ms since 1970). */
export interface Sent {
  uri: string
  after: string | null
  at: number
}

/** A hand-off that hasn't arrived after this long never will (another device, a cleared Spotify queue). */
export const SENT_FORGOTTEN_MS = 25 * 60_000

let counter = 0
const keyed = (item: QueueItem): QueueEntry => ({ ...item, key: `${Date.now().toString(36)}-${(counter++).toString(36)}` })

const isItem = (v: unknown): v is QueueItem => {
  const e = v as Partial<QueueItem> | null
  return !!e && typeof e.uri === 'string' && typeof e.name === 'string'
}
const isSent = (v: unknown): v is Sent => {
  const s = v as Partial<Sent> | null
  return !!s && typeof s.uri === 'string' && typeof s.at === 'number'
}

export class Queue {
  items: QueueEntry[] = []
  sent: Sent | null = null

  static restore(items: unknown, sent: unknown, now: number): Queue {
    const q = new Queue()
    if (Array.isArray(items)) q.items = items.filter(isItem).map(keyed)
    if (isSent(sent) && now - sent.at < SENT_FORGOTTEN_MS) q.sent = sent
    return q
  }

  /** How many songs at the front are fixed: the first, once Spotify has it. */
  get fixedCount(): 0 | 1 {
    return this.sent && this.items[0]?.uri === this.sent.uri ? 1 : 0
  }

  /** The songs still waiting: all but the one on its way (Spotify has that one already). */
  waiting(): QueueEntry[] {
    return this.items.slice(this.fixedCount)
  }

  isFixed(index: number): boolean {
    return index < this.fixedCount
  }

  add(items: QueueItem[]): void {
    this.items = [...this.items, ...items.map(keyed)]
  }

  playNext(items: QueueItem[]): void {
    const f = this.fixedCount
    this.items = [...this.items.slice(0, f), ...items.map(keyed), ...this.items.slice(f)]
  }

  move(from: number, to: number): void {
    const f = this.fixedCount
    if (from < f || from >= this.items.length) return
    const target = Math.max(f, Math.min(to, this.items.length - 1))
    const list = [...this.items]
    const [it] = list.splice(from, 1)
    list.splice(target, 0, it!)
    this.items = list
  }

  remove(index: number): void {
    if (index < this.fixedCount || index >= this.items.length) return
    this.items = this.items.filter((_, i) => i !== index)
  }

  clear(): void {
    this.items = this.items.slice(0, this.fixedCount)
  }

  reset(): void {
    this.items = []
    this.sent = null
  }

  /** The song to hand Spotify now, if any and none is on its way. */
  nextToSend(): QueueEntry | null {
    return this.sent || this.items.length === 0 ? null : this.items[0]!
  }

  canJump(index: number): boolean {
    return !this.sent && index >= 0 && index < this.items.length
  }

  /** A jump went through: `key`'s song is on its way, and the songs before it leave the queue. */
  jumped(key: string, sent: Sent): void {
    const at = this.items.findIndex((e) => e.key === key)
    if (at < 0) return
    this.items = this.items.slice(at)
    this.sent = sent
  }

  /** What Spotify is playing (checked often). A sent song that has started leaves the queue; a hand-off that never
   *  came is let go. Returns whether anything changed. */
  observe(playingUri: string | null, positionMs: number, now: number): boolean {
    const s = this.sent
    if (!s) return false
    // it started: it's playing, and it isn't the song that played when it was sent, or it is (the same song
    // queued again) but that one has started over since
    const arrived = playingUri === s.uri && (playingUri !== s.after || (positionMs < 8000 && now - s.at > 3000))
    if (arrived) {
      if (this.items[0]?.uri === s.uri) this.items = this.items.slice(1)
      this.sent = null
      return true
    }
    if (now - s.at > SENT_FORGOTTEN_MS) {
      this.sent = null
      return true
    }
    return false
  }
}
