// The record player inside the window: Spotify's Web Playback SDK, which makes nibify itself a Spotify
// device. The niben server hands out the access token and starts playback on this device.
import { REPEAT_MODES, type ControlOp, type RepeatMode } from '@shared/types'

export interface NowPlaying {
  uri: string
  /** the song as the album lists it, when Spotify swapped in another copy for your country ("relinking") */
  listedUri: string | null
  name: string
  artist: string
  album: string
  albumUri: string
  image: string | null
  ms: number
}

/** Where in the song Spotify last said it was, and when: the corner card runs the clock on from there. */
export interface SongClock {
  positionMs: number
  durationMs: number
  /** performance.now() at that report */
  at: number
}

type Status = 'off' | 'starting' | 'ready' | 'error'
export type UpNext = Pick<NowPlaying, 'name' | 'artist' | 'image'>

function toNowPlaying(t: Spotify.Track): NowPlaying {
  return {
    uri: t.uri,
    listedUri: t.linked_from?.uri ?? null,
    name: t.name,
    artist: t.artists.map((a) => a.name).join(', '),
    album: t.album.name,
    albumUri: t.album.uri,
    image: t.album.images[0]?.url ?? null,
    ms: t.duration_ms ?? 0,
  }
}

const idle = () => ({
  status: 'off' as Status,
  error: null as string | null,
  deviceId: null as string | null,
  paused: true,
  /** the album/playlist that is playing (to mark it in the list) */
  context: null as string | null,
  track: null as NowPlaying | null,
  clock: { positionMs: 0, durationMs: 0, at: 0 } as SongClock,
  shuffle: false,
  repeat: 'off' as RepeatMode,
  /** what Spotify will play after this song */
  nextUp: null as UpNext | null,
  /** the songs Spotify has lined up next (a couple at most) */
  nextUris: [] as string[],
  /** goes up whenever what Spotify said last stops holding: the player dropped out, sent no state, or came
   *  back as another device */
  lost: 0,
})

export const player = $state(idle())

// the volume is this computer's own, kept between launches (0–1)
const VOLUME_KEY = 'nibify:volume'
const DEFAULT_VOLUME = 0.8
function savedVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY)
    const v = Number(raw)
    return raw !== null && v >= 0 && v <= 1 ? v : DEFAULT_VOLUME
  } catch {
    return DEFAULT_VOLUME
  }
}
/** `level` is what plays; `beforeMute` is what unmuting goes back to. */
export const volume = $state({ level: savedVolume(), beforeMute: DEFAULT_VOLUME })

/** Is this the song that's playing (also when Spotify plays a relinked copy of it)? */
export const isPlayingSong = (uri: string): boolean => player.track?.uri === uri || player.track?.listedUri === uri

let sdk: Spotify.Player | null = null
/** Bumped by stopPlayer(): a start still waiting on the network sees it changed and gives up. */
let generation = 0
const SDK_URL = 'https://sdk.scdn.co/spotify-player.js'

// Shuffle and repeat live on Spotify's side: set them there and show the change at once. Only the latest
// click may undo itself on a refusal, and for a moment Spotify's own reports don't flip the button back.
const HOLD_MS = 2000
let holdShuffleUntil = 0
let holdRepeatUntil = 0
let shuffleClicks = 0
let repeatClicks = 0

function loadSdk(): Promise<typeof Spotify> {
  if (window.Spotify) return Promise.resolve(window.Spotify)
  return new Promise((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => (window.Spotify ? resolve(window.Spotify) : reject(new Error('no SDK')))
    const s = document.createElement('script')
    s.src = SDK_URL
    s.async = true
    s.onerror = () => reject(new Error('load'))
    document.head.append(s)
  })
}

function fail(message: string): void {
  player.status = 'error'
  player.error = message
}

export async function startPlayer(): Promise<void> {
  if (player.status === 'starting' || player.status === 'ready') return
  player.status = 'starting'
  player.error = null
  const mine = ++generation
  const stopped = (): boolean => mine !== generation

  const first = await window.nibify.spotifyToken()
  if (stopped()) return
  if (!first.ok) return fail(first.error)
  if (!first.value.streaming) return fail('The Spotify connection on niben.no was made without permission to play in apps. Reconnect Spotify there, then restart nibify.')

  let SpotifySdk: typeof Spotify
  try {
    SpotifySdk = await loadSdk()
  } catch {
    if (!stopped()) fail("Couldn't load Spotify's player. Check your connection.")
    return
  }
  if (stopped()) return

  let firstToken: string | null = first.value.token
  const created = new SpotifySdk.Player({
    name: 'nibify',
    volume: volume.level,
    getOAuthToken: (cb) => {
      if (firstToken) {
        cb(firstToken)
        firstToken = null
        return
      }
      void window.nibify.spotifyToken().then((r) => (r.ok ? cb(r.value.token) : fail(r.error)))
    },
  })
  sdk = created
  sdk.addListener('ready', ({ device_id }) => {
    if (player.deviceId && player.deviceId !== device_id) player.lost++
    player.deviceId = device_id
    player.status = 'ready'
  })
  sdk.addListener('not_ready', () => {
    player.lost++
    player.status = 'starting'
  })
  sdk.addListener('initialization_error', () => fail("This copy of nibify can't play Spotify (its Widevine module is missing or unsigned)."))
  sdk.addListener('authentication_error', () => fail("Spotify didn't accept the login. Reconnect Spotify on niben.no."))
  sdk.addListener('account_error', () => fail('Playing inside nibify needs Spotify Premium.'))
  sdk.addListener('playback_error', (e) => {
    player.error = `Spotify couldn't play that: ${e.message}`
  })
  sdk.addListener('player_state_changed', (s) => {
    // (no state: playback moved to another device)
    if (!s) {
      player.lost++
      return
    }
    player.paused = s.paused
    player.context = s.context.uri
    const at = performance.now()
    player.clock = { positionMs: s.position, durationMs: s.duration, at }
    // (a report that left before Spotify took a change of ours would flip the button back: let those pass)
    if (at > holdShuffleUntil) player.shuffle = s.shuffle
    if (at > holdRepeatUntil) player.repeat = REPEAT_MODES[s.repeat_mode] ?? 'off'
    const next = s.track_window.next_tracks[0]
    player.nextUp = next ? toNowPlaying(next) : null
    player.nextUris = s.track_window.next_tracks.map((n) => n.uri)
    const t = s.track_window.current_track
    player.track = t ? toNowPlaying(t) : null
  })
  const ok = await created.connect()
  if (stopped()) created.disconnect()
  else if (!ok) fail("Couldn't connect Spotify's player.")
}

/** Plays an album (or playlist) on this device; with `trackUri`, from that song on through the rest. */
export async function playRecord(uri: string, trackUri?: string): Promise<void> {
  if (!sdk || player.status !== 'ready' || !player.deviceId) {
    player.error = player.status === 'error' ? player.error : 'The record player is still warming up. Try again in a moment.'
    return
  }
  player.error = null
  await sdk.activateElement() // (a click is the user gesture browsers want before audio)
  const r = await window.nibify.play(uri, player.deviceId, trackUri)
  if (r.ok) player.context = uri
  else player.error = r.error
}

export function togglePlay(): void {
  void sdk?.togglePlay()
}

// Skipping and seeking go through niben, so a listening lock set there holds here too (it answers 423).
async function control(op: ControlOp, ms?: number): Promise<boolean> {
  const r = await window.nibify.control(op, ms)
  if (r.ok) player.error = null
  else {
    const message = r.code === 'http_423' ? 'This record is locked: listen to the end first.' : r.error
    player.error = message
    // a refusal is news for a moment, not a lasting state
    setTimeout(() => {
      if (player.error === message) player.error = null
    }, 6000)
  }
  return r.ok
}

/** Resolves true when Spotify took the skip (a lock on niben refuses it). */
export function nextTrack(): Promise<boolean> {
  return control('next')
}

export function previousTrack(): void {
  void control('previous')
}

export function seek(ms: number): void {
  const target = Math.max(0, Math.min(ms, player.clock.durationMs))
  const before = player.clock
  player.clock = { ...before, positionMs: target, at: performance.now() }
  void control('seek', target).then((ok) => {
    if (!ok) player.clock = before
  })
}

export function setVolume(level: number): void {
  volume.level = Math.max(0, Math.min(1, level))
  try {
    localStorage.setItem(VOLUME_KEY, String(volume.level))
  } catch {
    // (no storage: it just won't be remembered)
  }
  void sdk?.setVolume(volume.level)
}

export function toggleMute(): void {
  if (volume.level > 0) {
    volume.beforeMute = volume.level
    setVolume(0)
  } else setVolume(volume.beforeMute || DEFAULT_VOLUME)
}

export async function toggleShuffle(): Promise<void> {
  const was = player.shuffle
  const click = ++shuffleClicks
  player.shuffle = !was
  holdShuffleUntil = performance.now() + HOLD_MS
  const r = await window.nibify.setShuffle(!was)
  if (!r.ok && click === shuffleClicks) {
    player.shuffle = was
    player.error = r.error
  }
}

export async function cycleRepeat(): Promise<void> {
  const was = player.repeat
  const click = ++repeatClicks
  const next = REPEAT_MODES[(REPEAT_MODES.indexOf(was) + 1) % REPEAT_MODES.length]!
  player.repeat = next
  holdRepeatUntil = performance.now() + HOLD_MS
  const r = await window.nibify.setRepeat(next)
  if (!r.ok && click === repeatClicks) {
    player.repeat = was
    player.error = r.error
  }
}

/** How far into the song we are now, counting on from Spotify's last report while it plays. */
export function positionNow(now: number): number {
  const c = player.clock
  const ms = player.paused ? c.positionMs : c.positionMs + (now - c.at)
  return Math.max(0, Math.min(ms, c.durationMs))
}

export function stopPlayer(): void {
  generation++
  sdk?.disconnect()
  sdk = null
  Object.assign(player, idle())
}
