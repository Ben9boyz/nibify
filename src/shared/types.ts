// What the main process and the window say to each other. The window never talks to the niben server
// itself: the main process holds the session (see src/main/niben.ts) and answers through these calls.

export interface Album {
  id: string
  uri: string
  name: string
  artist: string
  year: string
  image: string | null
  thumb: string | null
}

export interface Account {
  username: string
}

/** Why a call failed. `http_<status>` carries the niben server's own message. */
export type ErrorCode = 'offline' | 'bad_reply' | 'bad_request' | 'spotify_not_connected' | 'session_lost' | 'unexpected' | `http_${number}`

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; code: ErrorCode }

export interface SpotifyToken {
  token: string
  /** false when the niben server's Spotify connection was made without the `streaming` scope */
  streaming: boolean
}

/** Exposed on `window.nibify` by the preload script. */
export interface NibifyApi {
  /** Who is logged in, if anyone. Logs in again by itself when the server session ran out. */
  account(): Promise<Result<Account | null>>
  /** Leave the username empty to log in as the site owner (the admin password). */
  login(username: string, password: string): Promise<Result<Account>>
  logout(): Promise<Result<null>>
  albums(): Promise<Result<Album[]>>
  spotifyToken(): Promise<Result<SpotifyToken>>
  play(uri: string, deviceId: string): Promise<Result<null>>
}
