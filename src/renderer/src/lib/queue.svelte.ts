// The queue as the window uses it: nibify's own list (lib/queue.ts), kept between launches, watching what
// Spotify plays: it hands the next song over shortly before the current one ends, and notes what has played.
import { untrack } from 'svelte'
import { Queue, type QueueEntry, type QueueItem } from './queue'
import { player, positionNow, nextTrack as spotifyNext, type NowPlaying } from './player.svelte'

const KEY = 'nibify:queue'
/** how long before a song ends the next queued one is handed to Spotify */
const HANDOFF_MS = 10_000
const PLAYED_KEPT = 30

function load(): Queue {
  try {
    return Queue.restore(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return new Queue()
  }
}

const q = load()

export const queue = $state({
  items: q.items,
  handed: q.handed as QueueEntry | null,
  /** recently played, newest first */
  played: [] as NowPlaying[],
  open: false,
  error: null as string | null,
})

function sync(): void {
  queue.items = q.items
  queue.handed = q.handed
  try {
    localStorage.setItem(KEY, JSON.stringify(q.snapshot()))
  } catch {
    // (no storage: the queue just won't outlive this run)
  }
}

export function addToQueue(items: QueueItem[]): void {
  q.add(items)
  sync()
}

export function playNext(items: QueueItem[]): void {
  q.playNext(items)
  sync()
}

export function moveInQueue(from: number, to: number): void {
  q.move(from, to)
  sync()
}

export function removeFromQueue(index: number): void {
  q.remove(index)
  sync()
}

export function clearQueue(): void {
  q.clear()
  sync()
}

/** Hand the first queued song to Spotify, if none is on its way. A refusal puts it back. */
async function handOff(): Promise<boolean> {
  const entry = q.handOff()
  sync()
  if (!entry) return q.handed !== null
  const r = await window.nibify.enqueue(entry.uri)
  if (!r.ok) {
    if (q.handed?.key === entry.key) q.handed = null
    queue.error = r.error
    sync()
    return false
  }
  return true
}

/** Next: the queue comes first, then the album or mix. */
export async function next(): Promise<void> {
  if (q.items.length > 0 && !(await handOff())) return
  spotifyNext()
}

/** Play a queued song now: the ones before it leave the queue. */
export async function jumpTo(index: number): Promise<void> {
  const entry = q.jumpTo(index)
  sync()
  if (!entry) return
  const r = await window.nibify.enqueue(entry.uri)
  if (!r.ok) {
    q.handed = null
    queue.error = r.error
    sync()
    return
  }
  spotifyNext()
}

export function toggleQueue(open = !queue.open): void {
  queue.open = open
}

/** Logging out: the next account starts with an empty queue. */
export function resetQueue(): void {
  q.items = []
  q.handed = null
  queue.played = []
  queue.open = false
  last = null
  sync()
}

// Watch Spotify: a song that starts leaves the queue if it was first; the one before goes on Recently played.
let last: NowPlaying | null = null
$effect.root(() => {
  $effect(() => {
    const now = player.track
    untrack(() => {
      if (!now || now.uri === last?.uri) return
      if (last) queue.played = [last, ...queue.played.filter((p) => p.uri !== last!.uri)].slice(0, PLAYED_KEPT)
      last = now
      if (q.started(now.uri) || (now.listedUri !== null && q.started(now.listedUri))) sync()
    })
  })
})

// Near the end of each song, hand the next queued one over (checked once a second while something plays).
setInterval(() => {
  if (player.paused || !player.track || q.items.length === 0 || q.handed) return
  const left = player.clock.durationMs - positionNow(performance.now())
  if (player.clock.durationMs > 0 && left <= HANDOFF_MS) void handOff()
}, 1000)
