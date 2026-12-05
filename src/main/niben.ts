// Talks to the niben server (api.php) on behalf of the app. The server already owns Spotify (OAuth, tokens,
// every spotify_* action), so nibify only needs a niben session. See docs/adr/0001 for why it works this way:
//  - the session cookie lives here, in the main process, and is sent on every call along with `X-Niben: 1`
//    (the server refuses writes without that header);
//  - PHP drops a session after 8 h without use, so the password is kept too (encrypted by the OS, see
//    vault.ts) and the client logs in again by itself, once, when the session is gone;
//  - some actions don't need a session and quietly answer for the site owner's room instead (spotify_public):
//    those are checked against the account's own room, so nobody is shown someone else's library.
import type { Account, Album, Artist, ControlOp, ErrorCode, Library, Mix, QueueItem, RepeatMode, Result, SearchResults, SpotifyToken, Track, TrackList, TrackSource } from '@shared/types'
import { fileUnder } from '@shared/filing'
import { CookieJar } from './cookies'

export interface Credentials {
  /** empty for the site owner, who logs in with the admin password alone */
  username: string
  password: string
}

export interface SavedSession {
  cookies: Record<string, string>
  /** null when the OS has no safe place for secrets: then only the cookie is kept. */
  credentials: Credentials | null
  /** the account's own room on niben (its user id; the owner is 1) */
  room: number | null
}

export interface SessionStore {
  load(): SavedSession | null
  save(s: SavedSession): void
  clear(): void
  /** Whether the password may be kept (only when the OS can encrypt it). */
  readonly canKeepSecrets: boolean
}

export interface NibenClientOptions {
  /** e.g. https://niben.no — api.php is under it */
  base: string
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>
  store: SessionStore
  /** give up on a request after this long (niben can be slow when it has to ask Spotify a lot) */
  timeoutMs?: number
}

const TIMEOUT_MS = 45_000

type Reply = Record<string, unknown>
type Method = 'GET' | 'POST'
type Payload = Record<string, unknown>
/** What goes with a call besides the action: a JSON body (POST) and/or extra query parameters. */
interface CallExtras {
  body?: Payload
  query?: Record<string, string>
}

class Failure extends Error {
  constructor(
    message: string,
    readonly code: ErrorCode,
  ) {
    super(message)
  }
}

const OWNER_ROOM = 1

export class NibenClient {
  private jar: CookieJar
  private credentials: Credentials | null
  private room: number | null

  constructor(private opts: NibenClientOptions) {
    const saved = opts.store.load()
    this.jar = new CookieJar(saved?.cookies)
    this.credentials = saved?.credentials ?? null
    this.room = saved?.room ?? null
  }

  account(): Promise<Result<Account | null>> {
    return attempt(async () => {
      const who = await this.whoAmI()
      if (who || !this.credentials) return who
      // the server forgot us (session ran out): log in again with the saved password
      return (await this.relogin()) ? this.whoAmI() : null
    })
  }

  login(username: string, password: string): Promise<Result<Account>> {
    return attempt(() => this.logIn({ username: username.trim(), password }))
  }

  logout(): Promise<Result<null>> {
    return attempt(async () => {
      try {
        await this.call('POST', 'logout', { body: {} })
      } finally {
        this.jar = new CookieJar()
        this.credentials = null
        this.room = null
        this.opts.store.clear()
      }
      return null
    })
  }

  library(): Promise<Result<Library>> {
    return attempt(async () => {
      const library = await this.inOwnRoom(() => this.call('GET', 'spotify_public'))
      if (library.connected !== true) throw new Failure('This niben account has no Spotify connected yet. Connect it on niben.no first.', 'spotify_not_connected')
      const albums = Array.isArray(library.albums) ? (library.albums as Reply[]) : []
      const mixes = Array.isArray(library.playlists) ? (library.playlists as Reply[]) : []
      return { albums: albums.map(toAlbum).sort(byArtist), mixes: mixes.map(toMix).filter((m) => m.uri !== '').sort(yoursFirst) }
    })
  }

  tracks(source: TrackSource, id: string): Promise<Result<TrackList>> {
    return attempt(async () => {
      // outside your own room the server only knows that room's library (404): a lapsed session looks like that
      const reply = await this.withSession('GET', 'spotify_tracks', { query: { type: source, id } }, ['http_401', 'http_404'])
      // api.php answers Spotify's own trouble with HTTP 200 and a flag
      if (reply.hidden === true) throw new Failure(`Spotify won't show this ${source === 'album' ? "album's" : "mix's"} songs. It may not be available where you are.`, 'not_available')
      if (reply.error === true) throw new Failure(`Couldn't get the songs from Spotify just now.`, 'tracks_unavailable')
      // (a playlist can hold local files and podcast episodes: they can't be played or taken out from here)
      const list = Array.isArray(reply.tracks) ? (reply.tracks as Reply[]) : []
      return { tracks: list.map(toTrack).filter((t) => t.uri.startsWith('spotify:track:')), complete: reply.partial !== true }
    })
  }

  /** api.php's spotify_search (needs your own session; under two letters it finds nothing, so nothing is asked). */
  search(query: string): Promise<Result<SearchResults>> {
    return attempt(async () => {
      const q = query.trim()
      const found: SearchResults = { query: q, songs: [], artists: [], albums: [], mixes: [] }
      if ([...q].length < 2) return found
      const reply = await this.withSession('GET', 'spotify_search', { query: { q } })
      const list = (v: unknown): Reply[] => (Array.isArray(v) ? (v as Reply[]).filter((x) => !!x && typeof x === 'object') : [])
      found.songs = uniqueBy(
        list(reply.tracks)
          .map((t) => ({ ...toTrack(t), image: strOrNull(t.img) ?? strOrNull(t.album_image) }))
          .filter((t) => t.uri.startsWith('spotify:track:')),
        (t) => t.uri,
      )
      found.artists = uniqueBy(list(reply.artists).map(toArtist).filter((a) => a.id !== ''), (a) => a.id)
      found.albums = uniqueBy(list(reply.albums).map(toAlbum).filter((a) => a.uri.startsWith('spotify:album:')), (a) => a.uri)
      found.mixes = uniqueBy(list(reply.playlists).map(toMix).filter((m) => m.uri.startsWith('spotify:playlist:')), (m) => m.uri)
      return found
    })
  }

  createMix(name: string): Promise<Result<{ uri: string; name: string }>> {
    return attempt(async () => {
      const reply = await this.withSession('POST', 'spotify_playlist_create', { body: { name } })
      if (typeof reply.uri !== 'string') throw new Failure('Spotify made no mix.', 'bad_reply')
      return { uri: reply.uri, name: str(reply.name) || name }
    })
  }

  renameMix(mixUri: string, name: string): Promise<Result<null>> {
    return this.mixChange('spotify_playlist_rename', { playlist: mixUri, name })
  }

  addToMix(mixUri: string, trackUri: string): Promise<Result<null>> {
    return this.mixChange('spotify_playlist_add', { playlist: mixUri, uri: trackUri })
  }

  removeFromMix(mixUri: string, trackUri: string): Promise<Result<null>> {
    return this.mixChange('spotify_playlist_remove', { playlist: mixUri, uri: trackUri })
  }

  moveInMix(mixUri: string, from: number, to: number): Promise<Result<null>> {
    return this.mixChange('spotify_playlist_move', { playlist: mixUri, from, to })
  }

  /** A change to a mix. The rename / remove / move actions are new on niben: an older niben.no doesn't know them and
   *  answers 404 (these actions have no other 404: Spotify's own trouble comes back as 502). */
  private mixChange(action: string, body: Payload): Promise<Result<null>> {
    return attempt(async () => {
      try {
        await this.withSession('POST', action, { body })
      } catch (e) {
        if (e instanceof Failure && e.code === 'http_404' && action !== 'spotify_playlist_add') {
          throw new Failure('niben.no needs an update before mixes can be changed like this.', 'needs_niben_update')
        }
        throw e
      }
      return null
    })
  }

  spotifyToken(): Promise<Result<SpotifyToken>> {
    return attempt(async () => {
      const reply = await this.withSession('POST', 'spotify_token', { body: {} })
      if (typeof reply.token !== 'string') throw new Failure('The niben server sent no Spotify token.', 'bad_reply')
      return { token: reply.token, streaming: reply.streaming === true }
    })
  }

  play(uri: string, deviceId: string, trackUri?: string): Promise<Result<null>> {
    return attempt(async () => {
      await this.withSession('POST', 'spotify_play', { body: { uri, device: deviceId, ...(trackUri ? { track: trackUri } : {}) } })
      return null
    })
  }

  control(op: ControlOp, ms?: number): Promise<Result<null>> {
    return attempt(async () => {
      await this.withSession('POST', 'spotify_control', { body: { op, ...(op === 'seek' ? { ms: Math.max(0, Math.round(ms ?? 0)) } : {}) } })
      return null
    })
  }

  setAlbumSaved(albumUri: string, saved: boolean): Promise<Result<null>> {
    return attempt(async () => {
      await this.withSession('POST', saved ? 'spotify_save' : 'spotify_unsave', { body: { uri: albumUri } })
      return null
    })
  }

  queueGet(): Promise<Result<QueueItem[]>> {
    return attempt(async () => {
      const reply = await this.withSession('GET', 'myqueue_get')
      return (Array.isArray(reply.items) ? (reply.items as Reply[]) : []).map(fromServerItem).filter((i) => i.uri !== '')
    })
  }

  queueSet(items: QueueItem[]): Promise<Result<null>> {
    return attempt(async () => {
      await this.withSession('POST', 'myqueue_set', { body: { items: items.map(toServerItem) } })
      return null
    })
  }

  /** api.php hands the song over once per (song, `after`), however many devices ask; the others hear `already`. */
  queueSend(trackUri: string, after: string): Promise<Result<{ already: boolean }>> {
    return attempt(async () => {
      const reply = await this.withSession('POST', 'myqueue_send', { body: { uri: trackUri, after } })
      return { already: reply.already === true }
    })
  }

  // Shuffle and repeat act on Spotify's active device (api.php sends no device id for them): that is nibify
  // whenever it is the one playing.
  setShuffle(on: boolean): Promise<Result<null>> {
    return attempt(async () => {
      await this.withSession('POST', 'spotify_control', { body: { op: 'shuffle', state: on } })
      return null
    })
  }

  setRepeat(mode: RepeatMode): Promise<Result<null>> {
    return attempt(async () => {
      await this.withSession('POST', 'spotify_repeat', { body: { state: mode } })
      return null
    })
  }

  // ── the session ─────────────────────────────────────────

  private async logIn(c: Credentials): Promise<Account> {
    const reply = c.username === '' ? await this.call('POST', 'login', { body: { password: c.password } }) : await this.call('POST', 'user_login', { body: { ...c } })
    const user = reply.user as Reply | undefined
    this.credentials = c
    this.room = typeof user?.id === 'number' ? user.id : OWNER_ROOM
    this.persist()
    return accountFrom(reply) ?? { username: c.username || 'owner' }
  }

  private async relogin(): Promise<boolean> {
    if (!this.credentials) return false
    try {
      await this.logIn(this.credentials)
      return true
    } catch {
      return false
    }
  }

  private async whoAmI(): Promise<Account | null> {
    return accountFrom(await this.call('GET', 'me'))
  }

  /** A call that needs the session. When it fails in a way a lapsed session would (`lapsedLooksLike`), and `me`
   *  confirms the session is gone, logs in again once and retries. Otherwise the failure is passed on as it is
   *  (e.g. "Spotify er ikke koblet til", a 401 from spotify_token with a live session). */
  private async withSession(method: Method, action: string, extras: CallExtras = {}, lapsedLooksLike: ErrorCode[] = ['http_401']): Promise<Reply> {
    try {
      return await this.call(method, action, extras)
    } catch (e) {
      if (!(e instanceof Failure) || !lapsedLooksLike.includes(e.code) || !this.credentials) throw e
      if ((await this.whoAmI()) || !(await this.relogin())) throw e
      return this.call(method, action, extras)
    }
  }

  /** For actions that answer without a session, for whichever room the server resolves. When that is not this
   *  account's own room, the session has lapsed: log in again once, and never hand back another room's data. */
  private async inOwnRoom(call: () => Promise<Reply>): Promise<Reply> {
    const first = await call()
    if (this.room === null || first.room === undefined || first.room === this.room) return first
    if (await this.relogin()) {
      const again = await call()
      if (again.room === this.room) return again
    }
    throw new Failure('Your niben session ran out and logging in again failed. Log out and log in again.', 'session_lost')
  }

  private async call(method: Method, action: string, { body, query }: CallExtras = {}): Promise<Reply> {
    const headers: Record<string, string> = { 'X-Niben': '1', Accept: 'application/json' }
    const cookie = this.jar.header()
    if (cookie) headers.Cookie = cookie
    if (body) headers['Content-Type'] = 'application/json'
    let res: Response
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), this.opts.timeoutMs ?? TIMEOUT_MS)
    try {
      const params = new URLSearchParams({ action, ...query })
      res = await this.opts.fetch(`${this.opts.base}/api.php?${params}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: stop.signal,
      })
    } catch {
      clearTimeout(timer)
      if (stop.signal.aborted) throw new Failure('niben took too long to answer. Try again.', 'timeout')
      throw new Failure("Can't reach the niben server. Check your connection.", 'offline')
    }
    if (this.jar.absorb(res.headers.getSetCookie())) this.persist()
    let reply: Reply
    try {
      reply = (await res.json()) as Reply
    } catch {
      if (stop.signal.aborted) throw new Failure('niben took too long to answer. Try again.', 'timeout')
      throw new Failure(`The niben server gave an unexpected answer (HTTP ${res.status}).`, 'bad_reply')
    } finally {
      clearTimeout(timer)
    }
    if (!res.ok) throw new Failure(typeof reply.error === 'string' ? reply.error : `The niben server said no (HTTP ${res.status}).`, `http_${res.status}`)
    return reply
  }

  private persist(): void {
    this.opts.store.save({ cookies: this.jar.toJSON(), credentials: this.opts.store.canKeepSecrets ? this.credentials : null, room: this.room })
  }
}

async function attempt<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await fn() }
  } catch (e) {
    if (e instanceof Failure) return { ok: false, error: e.message, code: e.code }
    return { ok: false, error: e instanceof Error ? e.message : String(e), code: 'unexpected' }
  }
}

/** Who a `me`, `login` or `user_login` reply says is logged in. */
function accountFrom(reply: Reply): Account | null {
  const user = reply.user as Reply | null | undefined
  if (user && typeof user.username === 'string') return { username: user.username }
  if (reply.admin === true) return { username: 'owner' }
  return null
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

function toAlbum(a: Reply): Album {
  return { id: str(a.id), uri: str(a.uri), name: str(a.name), artist: str(a.artist), artistId: strOrNull(a.artist_id), year: str(a.year), image: strOrNull(a.image), thumb: strOrNull(a.thumb) }
}

function toArtist(a: Reply): Artist {
  return { id: str(a.id), name: str(a.name), image: strOrNull(a.image) }
}

/** The list without repeats (Spotify can list the same thing twice): the first of each is kept. */
function uniqueBy<T>(list: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>()
  return list.filter((t) => {
    const k = key(t)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

// The queue's songs in api.php's own field names (myqueue_set keeps only these)
function toServerItem(i: QueueItem): Payload {
  return { uri: i.uri, name: i.name, artist: i.artist, ms: i.ms, img: i.image, album_image: i.image, album_uri: i.albumUri }
}
function fromServerItem(t: Reply): QueueItem {
  return { uri: str(t.uri), name: str(t.name), artist: str(t.artist), ms: typeof t.ms === 'number' ? t.ms : 0, image: strOrNull(t.img) ?? strOrNull(t.album_image), albumUri: strOrNull(t.album_uri) }
}

function toMix(m: Reply): Mix {
  return {
    id: str(m.id),
    uri: str(m.uri),
    name: str(m.name),
    owner: str(m.owner),
    editable: m.editable === true,
    image: strOrNull(m.image),
    thumb: strOrNull(m.thumb),
    count: typeof m.count === 'number' ? m.count : 0,
  }
}

/** Your own mixes first (they can be changed), then the rest; A–Z within each. */
function yoursFirst(a: Mix, b: Mix): number {
  return Number(b.editable) - Number(a.editable) || collator.compare(a.name, b.name)
}

function toTrack(t: Reply): Track {
  const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
  return {
    uri: str(t.uri),
    name: str(t.name),
    artist: str(t.artist),
    artistId: strOrNull(t.artist_id),
    album: strOrNull(t.album),
    albumUri: strOrNull(t.album_uri),
    image: strOrNull(t.img),
    added: typeof t.added === 'number' ? t.added : null,
    ms: num(t.ms, 0),
    n: num(t.n, 0),
    disc: num(t.disc, 1),
  }
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
function byArtist(a: Album, b: Album): number {
  return collator.compare(fileUnder(a.artist), fileUnder(b.artist)) || collator.compare(a.year, b.year) || collator.compare(a.name, b.name)
}
