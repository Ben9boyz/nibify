// Talks to the niben server (api.php) on behalf of the app. The server already owns Spotify (OAuth, tokens,
// every spotify_* action), so nibify only needs a niben session:
//  - the session cookie lives here, in the main process, and is sent on every call along with `X-Niben: 1`
//    (the server refuses writes without that header);
//  - PHP drops a session after 8 h without use, so the password is kept too (encrypted by the OS, see
//    vault.ts) and the client logs in again by itself, once, when the server says "log in".
import type { Account, Album, Result, SpotifyToken } from '@shared/types'
import { CookieJar } from './cookies'

export interface SavedSession {
  cookies: Record<string, string>
  /** null when the OS has no safe place for secrets: then only the cookie is kept. */
  login: { username: string; password: string } | null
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

type Json = Record<string, unknown>

class Failure extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message)
  }
}

export class NibenClient {
  private jar: CookieJar
  private login_: SavedSession['login']

  constructor(private opts: NibenClientOptions) {
    const saved = opts.store.load()
    this.jar = new CookieJar(saved?.cookies)
    this.login_ = saved?.login ?? null
  }

  account(): Promise<Result<Account | null>> {
    return attempt(async () => {
      const me = await this.call('GET', 'me')
      const who = whoFrom(me)
      if (who) return who
      if (!this.login_) return null
      // the server forgot us (session ran out): log in again with the saved password
      return (await this.relogin()) ? whoFrom(await this.call('GET', 'me')) : null
    })
  }

  login(username: string, password: string): Promise<Result<Account>> {
    return attempt(() => this.doLogin(username.trim(), password))
  }

  logout(): Promise<Result<null>> {
    return attempt(async () => {
      try {
        await this.call('POST', 'logout', {})
      } finally {
        this.jar = new CookieJar()
        this.login_ = null
        this.opts.store.clear()
      }
      return null
    })
  }

  albums(): Promise<Result<Album[]>> {
    return attempt(async () => {
      const j = await this.call('GET', 'spotify_public')
      if (j.connected !== true) throw new Failure('This niben account has no Spotify connected yet. Connect it on niben.no first.', 'spotify_not_connected')
      const list = Array.isArray(j.albums) ? (j.albums as Json[]) : []
      return list.map(toAlbum).sort(byArtist)
    })
  }

  spotifyToken(): Promise<Result<SpotifyToken>> {
    return attempt(async () => {
      const j = await this.authed('POST', 'spotify_token', {})
      if (typeof j.token !== 'string') throw new Failure('The niben server sent no Spotify token.', 'bad_reply')
      return { token: j.token, streaming: j.streaming === true }
    })
  }

  play(uri: string, deviceId: string): Promise<Result<null>> {
    return attempt(async () => {
      await this.authed('POST', 'spotify_play', { uri, device: deviceId })
      return null
    })
  }

  // ── plumbing ─────────────────────────────────────────────

  private async doLogin(username: string, password: string): Promise<Account> {
    const j = username === '' ? await this.call('POST', 'login', { password }) : await this.call('POST', 'user_login', { username, password })
    this.login_ = { username, password }
    this.persist()
    const user = j.user as Json | undefined
    return { username: typeof user?.username === 'string' ? user.username : username || 'owner' }
  }

  /** A call that needs the session: on "log in first" (401), logs in again once and retries. */
  private async authed(method: 'GET' | 'POST', action: string, body?: Json): Promise<Json> {
    try {
      return await this.call(method, action, body)
    } catch (e) {
      if (!(e instanceof Failure) || e.code !== 'http_401' || !this.login_) throw e
      if (!(await this.relogin())) throw e
      return this.call(method, action, body)
    }
  }

  private async relogin(): Promise<boolean> {
    if (!this.login_) return false
    try {
      await this.doLogin(this.login_.username, this.login_.password)
      return true
    } catch {
      return false
    }
  }

  private async call(method: 'GET' | 'POST', action: string, body?: Json): Promise<Json> {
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
    let j: Json
    try {
      j = (await res.json()) as Json
    } catch {
      throw new Failure(`The niben server gave an unexpected answer (HTTP ${res.status}).`, 'bad_reply')
    }
    if (!res.ok) throw new Failure(typeof j.error === 'string' ? j.error : `The niben server said no (HTTP ${res.status}).`, `http_${res.status}`)
    return j
  }

  private persist(): void {
    this.opts.store.save({ cookies: this.jar.toJSON(), login: this.opts.store.canKeepSecrets ? this.login_ : null })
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

function whoFrom(me: Json): Account | null {
  const user = me.user as Json | null | undefined
  if (user && typeof user.username === 'string') return { username: user.username }
  if (me.admin === true) return { username: 'owner' }
  return null
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

function toAlbum(a: Json): Album {
  return { id: str(a.id), uri: str(a.uri), name: str(a.name), artist: str(a.artist), year: str(a.year), image: strOrNull(a.image), thumb: strOrNull(a.thumb) }
}

const sortKey = (artist: string): string => artist.replace(/^the\s+/i, '')
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
function byArtist(a: Album, b: Album): number {
  return collator.compare(sortKey(a.artist), sortKey(b.artist)) || collator.compare(a.year, b.year) || collator.compare(a.name, b.name)
}

/** A store that lives only as long as the process: for tests, and as a fallback. */
export function memoryStore(opts: { canKeepSecrets?: boolean } = {}): SessionStore {
  let saved: SavedSession | null = null
  return {
    canKeepSecrets: opts.canKeepSecrets ?? true,
    load: () => (saved ? structuredClone(saved) : null),
    save: (s) => {
      saved = structuredClone(s)
    },
    clear: () => {
      saved = null
    },
  }
}
