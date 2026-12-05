// What the main process and the window say to each other. The window never talks to the niben server
// itself: the main process holds the session (see src/main/niben.ts) and answers through these calls.

export interface Album {
  id: string
  uri: string
  name: string
  artist: string
  /** the (first) artist's Spotify id, when known */
  artistId: string | null
  year: string
  image: string | null
  thumb: string | null
}

/** A mix is a Spotify playlist. `editable`: yours (or shared with you), so songs can be added, moved, taken out. */
export interface Mix {
  id: string
  uri: string
  name: string
  owner: string
  editable: boolean
  image: string | null
  thumb: string | null
  count: number
}

export interface Library {
  albums: Album[]
  mixes: Mix[]
}

/** Where a list of songs comes from. */
export type TrackSource = 'album' | 'playlist'

export interface Track {
  uri: string
  name: string
  artist: string
  artistId: string | null
  /** the album it's on (a playlist's songs come from all over) */
  album: string | null
  albumUri: string | null
  /** a small cover (playlist songs; album songs share their album's) */
  image: string | null
  /** when it was added to the playlist (Unix seconds) */
  added: number | null
  /** length in milliseconds */
  ms: number
  /** track number on its disc */
  n: number
  /** disc number (double albums start over at 1 on each disc) */
  disc: number
}

/** A song in nibify's queue (kept on the niben server: myqueue_*; see docs/adr/0002). */
export interface QueueItem {
  uri: string
  name: string
  artist: string
  ms: number
  image: string | null
  albumUri: string | null
}

export interface TrackList {
  tracks: Track[]
  /** false when Spotify only handed over part of the list (worth asking again later) */
  complete: boolean
}

/** An artist found by search. */
export interface Artist {
  id: string
  name: string
  image: string | null
}

/** What search found on all of Spotify, in Spotify's order. A song's `image` is its album's small cover. Mixes
 *  found are someone's playlists (`editable` false: whether one is yours is seen against the library). */
export interface SearchResults {
  query: string
  songs: Track[]
  artists: Artist[]
  albums: Album[]
  mixes: Mix[]
}

export interface Account {
  username: string
}

/** Why a call failed. `http_<status>` carries the niben server's own message. */
export type ErrorCode =
  | 'offline'
  | 'timeout'
  | 'bad_reply'
  | 'bad_request'
  | 'spotify_not_connected'
  | 'session_lost'
  | 'tracks_unavailable'
  | 'needs_niben_update'
  | 'not_available'
  | 'unexpected'
  | `http_${number}`

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; code: ErrorCode }

export interface SpotifyToken {
  token: string
  /** false when the niben server's Spotify connection was made without the `streaming` scope */
  streaming: boolean
}

/** Spotify's repeat modes, in the order the button steps through them: off, the whole album/playlist, the one song.
 *  (The SDK reports them by position: repeat_mode 0, 1, 2.) */
export const REPEAT_MODES = ['off', 'context', 'track'] as const
export type RepeatMode = (typeof REPEAT_MODES)[number]

/** Seeking and skipping go through niben, which refuses them while a listening lock is on. */
export type ControlOp = 'seek' | 'next' | 'previous'

/** Exposed on `window.nibify` by the preload script. */
export interface NibifyApi {
  /** Who is logged in, if anyone. Logs in again by itself when the server session ran out. */
  account(): Promise<Result<Account | null>>
  /** Leave the username empty to log in as the site owner (the admin password). */
  login(username: string, password: string): Promise<Result<Account>>
  logout(): Promise<Result<null>>
  /** The saved albums and the mixes, in one go. */
  library(): Promise<Result<Library>>
  tracks(source: TrackSource, id: string): Promise<Result<TrackList>>
  createMix(name: string): Promise<Result<{ uri: string; name: string }>>
  renameMix(mixUri: string, name: string): Promise<Result<null>>
  addToMix(mixUri: string, trackUri: string): Promise<Result<null>>
  removeFromMix(mixUri: string, trackUri: string): Promise<Result<null>>
  /** move the song at place `from` to place `to` (0 = first) */
  moveInMix(mixUri: string, from: number, to: number): Promise<Result<null>>
  spotifyToken(): Promise<Result<SpotifyToken>>
  /** Plays an album or playlist on the device; with `trackUri`, from that song on. */
  play(uri: string, deviceId: string, trackUri?: string): Promise<Result<null>>
  /** `ms` is the position to seek to */
  control(op: ControlOp, ms?: number): Promise<Result<null>>
  /** The queue, as kept on the niben server (the same on every device). */
  queueGet(): Promise<Result<QueueItem[]>>
  queueSet(items: QueueItem[]): Promise<Result<null>>
  setAlbumSaved(albumUri: string, saved: boolean): Promise<Result<null>>
  /** Searches all of Spotify (songs, artists, albums, mixes). Under two letters it finds nothing. */
  search(query: string): Promise<Result<SearchResults>>
  /** Puts text on the system clipboard. */
  copyText(text: string): Promise<Result<null>>
  /** A cover's bytes from Spotify's image host (https://*.scdn.co only), for when the window can't read it itself. */
  cover(url: string): Promise<Result<{ type: string; bytes: Uint8Array }>>
  /** Hands one song to Spotify's own queue, once: `after` is the song playing now. `already` = another device beat us to it. */
  queueSend(trackUri: string, after: string): Promise<Result<{ already: boolean }>>
  setShuffle(on: boolean): Promise<Result<null>>
  setRepeat(mode: RepeatMode): Promise<Result<null>>
}
