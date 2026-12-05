// When the record ends. Started at login, stopped at logout: watches Spotify's reports and counts the songs you
// skipped on the record that's playing. When an album or mix plays to its end with nothing queued, Intentional
// listening shows the end page; Free listening only says so in a short note. Nothing starts playing on its own.
// The rules are in lib/ending.ts.
import { untrack } from 'svelte'
import type { Album } from '@shared/types'
import { EndWatch, afterEnd, pickThree, type Report } from './ending'
import { player, positionNow, type NowPlaying } from './player.svelte'
import { carryOn, next, playingQueued, queue } from './queue.svelte'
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
let watch = new EndWatch()
/** the song of the last report that had one playing (the end page falls back on it for the record's name) */
let lastSong: NowPlaying | null = null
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
  const song = lastSong
  const ended = watch.report(snapshot())
  if (player.track && !player.paused) lastSong = player.track
  if (ended) void whenEnded(ended.context, song, ended.skips)
}

/** Next, from the listening view or the corner card: counts a skip on the record when it's before half the song. */
export async function skipNext(): Promise<void> {
  // (what Spotify says now, before the skip changes it; marked before the skip goes out, since Spotify's report
  // of it can arrive before niben's answer does)
  const undo = watch.nextPressed(performance.now(), positionNow(performance.now()), player.clock.durationMs, {
    last: player.nextUris.length === 0 && queue.items.length === 0,
    fromQueue: playingQueued(),
  })
  if (!(await next())) undo()
}

async function whenEnded(context: string | null, song: NowPlaying | null, skips: number): Promise<void> {
  const then = afterEnd(context, queue.items.length, room.mode)
  if (then.do === 'carry-on') return void carryOn()
  if (then.do === 'note') return say(then.text)
  const uri = context!
  const mine = generation
  const album = then.source === 'album' ? albumByUri(uri) : undefined
  const mix = then.source === 'playlist' ? mixByUri(uri) : undefined
  const title = album?.name ?? mix?.name ?? (then.source === 'album' ? song?.album : null) ?? 'This mix'
  const byline = album?.artist ?? (mix ? (mix.owner ? `a mix by ${mix.owner}` : 'your mix') : (song?.artist ?? ''))
  const image = album?.image ?? mix?.image ?? (then.source === 'album' ? (song?.image ?? null) : null)
  const r = await tracksFor(then.source, then.id)
  // (meanwhile: logged out, or something else started playing)
  if (mine !== generation || !player.paused || (player.context !== null && player.context !== uri)) return
  const ms = r.ok && r.value.tracks.length > 0 ? r.value.tracks.reduce((sum, t) => sum + t.ms, 0) : null
  ending.finished = { kind: then.kind, uri, title, byline, image, ms, skips, picks: pickThree(library.albums ?? [], uri, Date.now()) }
  go({ kind: 'end' })
}

/** Start at login. Returns the stop for logout, which also forgets everything. */
export function startEnding(): () => void {
  const stop = $effect.root(() => {
    $effect(() => {
      // every report from Spotify brings a new clock
      void player.clock
      void player.paused
      untrack(observe)
    })
    $effect(() => {
      void player.lost
      untrack(() => watch.lost())
    })
  })
  return () => {
    stop()
    generation++
    watch = new EndWatch()
    lastSong = null
    ending.finished = null
  }
}
