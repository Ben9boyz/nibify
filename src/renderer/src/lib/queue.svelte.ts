// The queue as the window uses it. The list is the one on the niben server (loaded at login and whenever the
// window comes back into view, saved shortly after each change). A driver, started at login and stopped at
// logout, watches Spotify: shortly before a song ends it hands the next queued song over (once: myqueue_send),
// and a sent song that starts playing leaves the queue. See docs/adr/0002 and lib/queue.ts for the rules.
import { untrack } from 'svelte'
import type { Album, QueueItem, Track } from '@shared/types'
import { Queue, type QueueEntry, type Sent } from './queue'
import { player, positionNow, nextTrack as spotifyNext, togglePlay, type NowPlaying } from './player.svelte'
import { say } from './toast.svelte'

/** how long before a song ends the next queued song is handed to Spotify */
const LEAD_MS = 15_000
/** after a refused hand-off, wait this long before trying again */
const RETRY_MS = 20_000
const SENT_KEY = 'nibify:queue-sent'
const PLAYED_KEY = 'nibify:played'
const PLAYED_KEPT = 30

let q = new Queue()

/** A queue problem: shown in the drawer, and as a note at the bottom of the window (the drawer is usually shut). */
function trouble(message: string): void {
  queue.error = message
  say(`Queue: ${message}`)
}

export const queue = $state({
  items: [] as QueueEntry[],
  /** how many songs at the front are fixed (the one on its way) */
  fixed: 0,
  /** recently played, newest first */
  played: readPlayed(),
  open: false,
  error: null as string | null,
  /** read out to screen readers when something moves */
  said: '',
})

function readPlayed(): NowPlaying[] {
  try {
    const v = JSON.parse(localStorage.getItem(PLAYED_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? (v as NowPlaying[]).slice(0, PLAYED_KEPT) : []
  } catch {
    return []
  }
}

function remember(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // (no storage: just not remembered)
  }
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
let editedAt = 0

/** Show what changed, and (for edits) save the list to niben a moment later. */
function show(save = false): void {
  queue.items = q.items
  queue.fixed = q.fixedCount
  remember(SENT_KEY, q.sent)
  if (!save) return
  editedAt = Date.now()
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    const items = queuedItems()
    void window.nibify.queueSet(items).then((r) => {
      if (!r.ok) trouble(r.error)
    })
  }, 500)
}

// a queue entry as a plain item (without the key that tells copies apart)
const plain = (e: QueueEntry): QueueItem => ({ uri: e.uri, name: e.name, artist: e.artist, ms: e.ms, image: e.image, albumUri: e.albumUri })

/** The queue's songs as plain items. */
export const queuedItems = (): QueueItem[] => q.items.map(plain)

/** The songs still waiting in the queue: not the one already handed to Spotify (that one is as good as played). */
export const waitingItems = (): QueueItem[] => q.waiting().map(plain)

/** Change the list, then show and save it. */
function edit(change: (q: Queue) => void, said = ''): void {
  change(q)
  queue.said = said
  show(true)
}

// (adding is announced by whoever adds: the menu's note, the album page's note)
export const addToQueue = (items: QueueItem[]): void => edit((q) => q.add(items))
export const playNext = (items: QueueItem[]): void => edit((q) => q.playNext(items))
export const moveInQueue = (from: number, to: number): void =>
  edit((q) => q.move(from, to), `${q.items[from]?.name ?? 'Song'} moved to place ${Math.max(q.fixedCount, Math.min(to, q.items.length - 1)) + 1}`)
export const removeFromQueue = (index: number): void => edit((q) => q.remove(index), `${q.items[index]?.name ?? 'Song'} removed`)
/** Remove a song by its entry, wherever it is by now (the queue may have moved on since it was picked). */
export const removeQueued = (key: string): void => removeFromQueue(q.items.findIndex((e) => e.key === key))
export const clearQueue = (): void => edit((q) => q.clear(), 'Queue cleared')

// ── handing songs to Spotify ──

let sending: Promise<boolean> | null = null
let retryAt = 0

/** Hand the first queued song to Spotify, unless one is on its way already. Resolves true once it is. */
function sendNext(): Promise<boolean> {
  if (q.sent) return Promise.resolve(true)
  if (sending) return sending
  const head = q.nextToSend()
  if (!head || Date.now() < retryAt) return Promise.resolve(false)
  const after = player.track?.uri ?? ''
  sending = window.nibify.queueSend(head.uri, after).then((r) => {
    sending = null
    if (!r.ok) {
      retryAt = Date.now() + RETRY_MS
      trouble(r.error)
      return false
    }
    queue.error = null
    if (q.items[0]?.key === head.key) q.sent = { uri: head.uri, after: after || null, at: Date.now() }
    show()
    return true
  })
  return sending
}

/** Next: the queue comes first (waiting for its song to be on its way), then the album or mix. Resolves true when
 *  Spotify took the skip. */
export async function next(): Promise<boolean> {
  if (q.items.length > 0) await sendNext()
  return spotifyNext()
}

/** The record ran out while songs were still queued (one queued in its last seconds, or a hand-off held back after
 *  a refusal): hand the first one over now, then go on to it. */
export async function carryOn(): Promise<void> {
  if (q.items.length === 0) return
  retryAt = 0 // (this is the moment it's needed: try now)
  if (!(await sendNext())) return
  if (!(await spotifyNext()) && player.paused) togglePlay()
}

/** Is the song playing one that came from the queue (not from the record)? */
export const playingQueued = (): boolean => player.track !== null && playingFromQueue === player.track.uri

/** Play a queued song now. Nothing changes until Spotify has it; then the songs before it leave the queue. */
export async function jumpTo(index: number): Promise<void> {
  if (!q.canJump(index)) {
    queue.said = q.sent ? 'A song is already on its way: wait for it to start' : ''
    return
  }
  const target = q.items[index]!
  const after = player.track?.uri ?? ''
  const r = await window.nibify.queueSend(target.uri, after)
  if (!r.ok) {
    trouble(r.error)
    return
  }
  const sent: Sent = { uri: target.uri, after: after || null, at: Date.now() }
  edit((q) => q.jumped(target.key, sent), `Playing ${target.name} next`)
  void spotifyNext()
}

/** An album's song as a queue entry. */
export const toQueueItem = (t: Track, album: Album): QueueItem => ({
  uri: t.uri,
  name: t.name,
  artist: t.artist,
  ms: t.ms,
  image: album.thumb ?? album.image,
  albumUri: album.uri,
})

export function toggleQueue(open = !queue.open): void {
  queue.open = open
}

// ── the driver: runs while someone is logged in ──

let lastTrack: NowPlaying | null = null
/** the song that arrived from the queue and is playing */
let playingFromQueue: string | null = null

function drive(): void {
  const t = player.track
  // a new song: the one before goes on Recently played
  if (t && t.uri !== lastTrack?.uri) {
    if (lastTrack) {
      queue.played = [lastTrack, ...queue.played].slice(0, PLAYED_KEPT)
      remember(PLAYED_KEY, queue.played)
    }
    lastTrack = t
  }
  const now = Date.now()
  const pos = t ? positionNow(performance.now()) : 0
  const sent = q.sent?.uri
  if (q.observe(t?.uri ?? null, pos, now) || (t?.listedUri && q.observe(t.listedUri, pos, now))) {
    if (t && !q.sent && (sent === t.uri || sent === t.listedUri)) playingFromQueue = t.uri
    show(true)
  }
  if (t?.uri !== playingFromQueue) playingFromQueue = null
  if (!t || player.paused || player.clock.durationMs <= 0 || q.items.length === 0) return
  if (player.clock.durationMs - pos <= LEAD_MS) void sendNext()
}

async function load(): Promise<void> {
  if (Date.now() - editedAt < 3000) return // (what was just edited here wins over a slow answer)
  const r = await window.nibify.queueGet()
  if (!r.ok) {
    trouble(r.error)
    return
  }
  let sent: unknown = null
  try {
    sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? 'null')
  } catch {
    // (no storage)
  }
  q = Queue.restore(r.value, sent, Date.now())
  show()
}

/** Start at login: load the queue, and watch Spotify. Returns the stop for logout. */
export function startQueue(): () => void {
  void load()
  const timer = setInterval(drive, 1000)
  const stopEffect = $effect.root(() => {
    $effect(() => {
      void player.track
      void player.clock
      untrack(drive) // (drive reads and writes the queue: only Spotify's reports should set it off)
    })
  })
  // another device may have changed the queue meanwhile
  const onVisible = (): void => {
    if (!document.hidden) void load()
  }
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    clearInterval(timer)
    stopEffect()
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** Logging out: the next account starts clean. */
export function resetQueue(): void {
  clearTimeout(saveTimer)
  q = new Queue()
  sending = null
  retryAt = 0
  lastTrack = null
  playingFromQueue = null
  queue.played = []
  queue.open = false
  queue.error = null
  queue.said = ''
  remember(PLAYED_KEY, null)
  remember(SENT_KEY, null)
  queue.items = []
  queue.fixed = 0
}
