// When the record ends. Started at login, stopped at logout: watches Spotify's reports and counts the songs you
// skipped on the record that's playing. When an album or mix plays to its end with nothing queued, Intentional
// listening shows the end page; Free listening only says so in a short note. Nothing starts playing on its own.
// The rules are in lib/ending.ts.
import { untrack } from 'svelte'
import type { Album } from '@shared/types'
import { countsAsSkip, hasEnded, pickThree, type Report } from './ending'
import { player, positionNow, type NowPlaying } from './player.svelte'
import { next, queue } from './queue.svelte'
import { albumByUri, library, mixByUri, tracksFor } from './library.svelte'
import { room } from './room.svelte'
import { go } from './nav.svelte'
import { say } from './toast.svelte'

export interface Finished {
  kind: 'record' | 'CD'
  uri: string
  title: string
  byline: string
  image: string | null
  /** how long the record is (null: Spotify didn't say) */
  ms: number | null
  skips: number
  /** three records from your library to choose from */
  picks: Album[]
}

export const ending = $state({ finished: null as Finished | null })

// plain bookkeeping, not rendered from
let before: Report | null = null
/** the song that was playing in `before` */
let lastSong: NowPlaying | null = null
/** the record playing and how many of its songs were skipped */
let run = { context: null as string | null, skips: 0 }
/** Next was pressed on the last song (and Spotify hasn't reported since) */
let skippedLast = false
/** bumped at logout: an end still looking up its record gives up */
let generation = 0

function snapshot(): Report {
  return {
    context: player.context,
    track: player.track?.uri ?? null,
    paused: player.paused,
    positionMs: player.clock.positionMs,
    durationMs: player.clock.durationMs,
    nextUris: player.nextUris.slice(),
    repeat: player.repeat,
    at: player.clock.at,
  }
}

function observe(): void {
  if (player.status !== 'ready') return
  const now = snapshot()
  if (now.context && now.context !== run.context) run = { context: now.context, skips: 0 }
  const done = hasEnded(before, now, { skippedLast })
  const was = before
  const song = lastSong
  skippedLast = false
  before = now
  if (player.track) lastSong = player.track
  if (done && was) void ended(was.context, song, run.skips)
}

/** Next, from the listening view or the corner card: counts a skip when it's before half the song. */
export async function skipNext(): Promise<void> {
  // (what Spotify says now, before the skip changes it)
  const pos = positionNow(performance.now())
  const duration = player.clock.durationMs
  const last = player.nextUris.length === 0 && queue.items.length === 0
  const skip = countsAsSkip(pos, duration)
  const counted = run
  // marked before the skip goes out: Spotify's report of it can arrive before niben's answer does
  if (skip) counted.skips++
  skippedLast = last
  const ok = await next()
  if (!ok) {
    if (skip) counted.skips = Math.max(0, counted.skips - 1)
    skippedLast = false
  }
}

async function ended(context: string | null, song: NowPlaying | null, skips: number): Promise<void> {
  if (queue.items.length > 0) return // (something is queued: that plays, the record hasn't really ended)
  const parts = context?.split(':') ?? []
  const source = parts[1] === 'album' ? 'album' : parts[1] === 'playlist' ? 'playlist' : null
  if (!context || !source || !parts[2]) {
    say('That was it. Nothing else is queued.')
    return
  }
  const kind = source === 'playlist' ? 'CD' : 'record'
  if (room.mode !== 'intentional') {
    say(`That was the whole ${kind}. Nothing plays next unless you choose it.`)
    return
  }
  const mine = generation
  const album = source === 'album' ? albumByUri(context) : undefined
  const mix = source === 'playlist' ? mixByUri(context) : undefined
  const title = album?.name ?? mix?.name ?? (source === 'album' ? song?.album : null) ?? 'This mix'
  const byline = album?.artist ?? (mix ? (mix.owner ? `a mix by ${mix.owner}` : 'your mix') : (song?.artist ?? ''))
  const image = album?.image ?? mix?.image ?? (source === 'album' ? (song?.image ?? null) : null)
  const r = await tracksFor(source, parts[2])
  if (mine !== generation) return
  const ms = r.ok && r.value.tracks.length > 0 ? r.value.tracks.reduce((sum, t) => sum + t.ms, 0) : null
  ending.finished = { kind, uri: context, title, byline, image, ms, skips, picks: pickThree(library.albums ?? [], context, Date.now()) }
  go({ kind: 'end' })
}

/** Start at login. Returns the stop for logout. */
export function startEnding(): () => void {
  const stop = $effect.root(() => {
    $effect(() => {
      // every report from Spotify brings a new clock
      void player.clock
      void player.paused
      untrack(observe)
    })
  })
  return () => {
    stop()
    resetEnding()
  }
}

/** Logging out: the next account starts clean. */
export function resetEnding(): void {
  generation++
  before = null
  lastSong = null
  run = { context: null, skips: 0 }
  skippedLast = false
  ending.finished = null
}
