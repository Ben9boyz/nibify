// Talks to the niben server (api.php) on behalf of the app. The server already owns Spotify (OAuth, tokens,
// every spotify_* action), so nibify only needs a niben session. See docs/adr/0001 for why it works this way:
//  - the session cookie lives here, in the main process, and is sent on every call along with `X-Niben: 1`
//    (the server refuses writes without that header);
//  - PHP drops a session after 8 h without use, so the password is kept too (encrypted by the OS, see
//    vault.ts) and the client logs in again by itself, once, when the session is gone;
//  - some actions don't need a session and quietly answer for the site owner's room instead (spotify_public):
//    those are checked against the account's own room, so nobody is shown someone else's library.
import type { Account, Album, ErrorCode, Result, SpotifyToken } from '@shared/types'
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
}

type Reply = Record<string, unknown>
type Method = 'GET' | 'POST'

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
        await this.call('POST', 'logout', {})
      } finally {
        this.jar = new CookieJar()
        this.credentials = null
        this.room = null
        this.opts.store.clear()
      }
      return null
    })
  }

  albums(): Promise<Result<Album[]>> {
    return attempt(async () => {
      const library = await this.inOwnRoom(() => this.call('GET', 'spotify_public'))
      if (library.connected !== true) throw new Failure('This niben account has no Spotify connected yet. Connect it on niben.no first.', 'spotify_not_connected')
      const list = Array.isArray(library.albums) ? (library.albums as Reply[]) : []
      return list.map(toAlbum).sort(byArtist)
    })
  }

  spotifyToken(): Promise<Result<SpotifyToken>> {
    return attempt(async () => {
      const reply = await this.withSession('POST', 'spotify_token', {})
      if (typeof reply.token !== 'string') throw new Failure('The niben server sent no Spotify token.', 'bad_reply')
      return { token: reply.token, streaming: reply.streaming === true }
    })
  }

  play(uri: string, deviceId: string): Promise<Result<null>> {
    return attempt(async () => {
      await this.withSession('POST', 'spotify_play', { uri, device: deviceId })
      return null
    })
  }

  // ── the session ─────────────────────────────────────────

  private async logIn(c: Credentials): Promise<Account> {
    const reply = c.username === '' ? await this.call('POST', 'login', { password: c.password }) : await this.call('POST', 'user_login', { ...c })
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

  /** A call that needs the session. On a 401 whose cause is a lapsed session, logs in again once and retries.
   *  Other 401s (e.g. "Spotify er ikke koblet til" from spotify_token) are passed on as they are. */
  private async withSession(method: Method, action: string, body?: Reply): Promise<Reply> {
    try {
      return await this.call(method, action, body)
    } catch (e) {
      if (!(e instanceof Failure) || e.code !== 'http_401' || !this.credentials) throw e
      if ((await this.whoAmI()) || !(await this.relogin())) throw e
      return this.call(method, action, body)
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

  private async call(method: Method, action: string, body?: Reply): Promise<Reply> {
    const headers: Record<string, string> = { 'X-Niben': '1', Accept: 'application/json' }
    const cookie = this.jar.header()
    if (cookie) headers.Cookie = cookie
    if (body) headers['Content-Type'] = 'application/json'
    let res: Response
    try {
      res = await this.opts.fetch(`${this.opts.base}/api.php?action=${encodeURIComponent(action)}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      })
    } catch {
      throw new Failure("Can't reach the niben server. Check your connection.", 'offline')
    }
    if (this.jar.absorb(res.headers.getSetCookie())) this.persist()
    let reply: Reply
    try {
      reply = (await res.json()) as Reply
    } catch {
      throw new Failure(`The niben server gave an unexpected answer (HTTP ${res.status}).`, 'bad_reply')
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
  return { id: str(a.id), uri: str(a.uri), name: str(a.name), artist: str(a.artist), year: str(a.year), image: strOrNull(a.image), thumb: strOrNull(a.thumb) }
}

const sortKey = (artist: string): string => artist.replace(/^the\s+/i, '')
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
function byArtist(a: Album, b: Album): number {
  return collator.compare(sortKey(a.artist), sortKey(b.artist)) || collator.compare(a.year, b.year) || collator.compare(a.name, b.name)
}
