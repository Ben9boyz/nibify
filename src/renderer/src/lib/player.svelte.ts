// The record player inside the window: Spotify's Web Playback SDK, which makes nibify itself a Spotify
// device. The niben server hands out the access token and starts playback on this device.
import type { RepeatMode } from '@shared/types'

export interface NowPlaying {
  uri: string
  /** the song as the album lists it, when Spotify swapped in another copy for your country ("relinking") */
  listedUri: string | null
  name: string
  artist: string
  album: string
  albumUri: string
  image: string | null
}

/** Where in the song Spotify last said it was, and when: the corner card runs the clock on from there. */
export interface SongClock {
  positionMs: number
  durationMs: number
  /** performance.now() at that report */
  at: number
}

type Status = 'off' | 'starting' | 'ready' | 'error'
const REPEAT: RepeatMode[] = ['off', 'context', 'track']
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
  nextUp: null as { name: string; artist: string; image: string | null } | null,
})

export const player = $state(idle())

// the volume is this computer's own, kept between launches (0–1)
const VOLUME_KEY = 'nibify:volume'
function savedVolume(): number {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY))
    return localStorage.getItem(VOLUME_KEY) !== null && v >= 0 && v <= 1 ? v : 0.8
  } catch {
    return 0.8
  }
}
export const volume = $state({ level: savedVolume() })

/** Is this the song that's playing (also when Spotify plays a relinked copy of it)? */
export const isPlayingSong = (uri: string): boolean => player.track?.uri === uri || player.track?.listedUri === uri

let sdk: Spotify.Player | null = null
/** Bumped by stopPlayer(): a start still waiting on the network sees it changed and gives up. */
let generation = 0
const SDK_URL = 'https://sdk.scdn.co/spotify-player.js'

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
    player.deviceId = device_id
    player.status = 'ready'
  })
  sdk.addListener('not_ready', () => {
    player.status = 'starting'
  })
  sdk.addListener('initialization_error', () => fail("This copy of nibify can't play Spotify (its Widevine module is missing or unsigned)."))
  sdk.addListener('authentication_error', () => fail("Spotify didn't accept the login. Reconnect Spotify on niben.no."))
  sdk.addListener('account_error', () => fail('Playing inside nibify needs Spotify Premium.'))
  sdk.addListener('playback_error', (e) => {
    player.error = `Spotify couldn't play that: ${e.message}`
  })
  sdk.addListener('player_state_changed', (s) => {
    if (!s) return
    player.paused = s.paused
    player.context = s.context.uri
    player.clock = { positionMs: s.position, durationMs: s.duration, at: performance.now() }
    player.shuffle = s.shuffle
    player.repeat = REPEAT[s.repeat_mode] ?? 'off'
    const next = s.track_window.next_tracks[0]
    player.nextUp = next ? { name: next.name, artist: next.artists.map((a) => a.name).join(', '), image: next.album.images[0]?.url ?? null } : null
    const t = s.track_window.current_track
    player.track = t
      ? { uri: t.uri, listedUri: t.linked_from?.uri ?? null, name: t.name, artist: t.artists.map((a) => a.name).join(', '), album: t.album.name, albumUri: t.album.uri, image: t.album.images[0]?.url ?? null }
      : null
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

export function nextTrack(): void {
  void sdk?.nextTrack()
}

export function previousTrack(): void {
  void sdk?.previousTrack()
}

export function seek(ms: number): void {
  if (!sdk) return
  player.clock = { ...player.clock, positionMs: Math.max(0, Math.min(ms, player.clock.durationMs)), at: performance.now() }
  void sdk.seek(Math.round(player.clock.positionMs))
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

/** Shuffle and repeat live on Spotify's side: set them there, show the change at once, undo it if refused. */
export async function toggleShuffle(): Promise<void> {
  const was = player.shuffle
  player.shuffle = !was
  const r = await window.nibify.setShuffle(!was)
  if (!r.ok) {
    player.shuffle = was
    player.error = r.error
  }
}

export async function cycleRepeat(): Promise<void> {
  const was = player.repeat
  const next = REPEAT[(REPEAT.indexOf(was) + 1) % REPEAT.length]!
  player.repeat = next
  const r = await window.nibify.setRepeat(next)
  if (!r.ok) {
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
