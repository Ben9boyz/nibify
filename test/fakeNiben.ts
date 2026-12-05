// A stand-in for niben's api.php: just the parts nibify uses, with the same rules —
// the `niben_admin` session cookie, writes needing `X-Niben: 1`, `{error}` bodies with an HTTP status,
// the owner logging in with `login` (password only) and users with `user_login`.
// `handle` is a plain fetch-style function, so unit tests call it directly and the e2e run serves it over HTTP.

export interface FakeAlbum {
  id: string
  uri: string
  name: string
  artist: string
  artist_id?: string
  year: string
  image: string | null
  thumb: string | null
}

export interface FakeMix {
  id: string
  uri: string
  name: string
  owner: string
  editable: boolean
  image: string | null
  thumb: string | null
  count: number
}

/** What "all of Spotify" holds for spotify_search, in api.php's own shapes. */
export interface FakeCatalog {
  albums: FakeAlbum[]
  tracks: Record<string, unknown>[]
  artists: { id: string; name: string; image: string | null }[]
  playlists: FakeMix[]
}

export interface FakeNibenOptions {
  ownerPassword?: string
  users?: Record<string, string>
  /** the logged-in user's (kari's) saved albums */
  albums?: FakeAlbum[]
  mixes?: FakeMix[]
  /** the site owner's saved albums: what api.php shows when it falls back to the owner's room */
  ownerAlbums?: FakeAlbum[]
  spotifyConnected?: boolean
  streaming?: boolean
  /** everything spotify_search can find */
  catalog?: FakeCatalog
}

interface Session {
  uid: number
  username: string
}

export class FakeNiben {
  readonly sessions = new Map<string, Session>()
  readonly calls: { action: string; body: Record<string, unknown> | null }[] = []
  /** album id → how spotify_tracks should fail for it, the way api.php does it (always HTTP 200) */
  readonly trackTrouble = new Map<string, 'error' | 'hidden' | 'partial'>()
  readonly plays: { uri: string; device: string; track?: string }[] = []
  readonly controls: Record<string, unknown>[] = []
  /** songs handed to Spotify's own queue (myqueue_send) */
  readonly enqueued: string[] = []
  /** the queue as api.php keeps it (my_queue): its own field names */
  myQueue: Record<string, unknown>[] = []
  private lastSent: { uri: string; after: string; t: number } | null = null
  /** a listening lock (Intentional mode): seeking and skipping are refused with 423 until then */
  lockedUntil = 0
  /** what was asked of playlists, in order */
  readonly mixChanges: Record<string, unknown>[] = []
  /** each mix's songs, as Spotify holds them (changed by add / remove / move) */
  private mixSongs = new Map<string, Record<string, unknown>[]>()
  private songsOf(id: string): Record<string, unknown>[] {
    if (!this.mixSongs.has(id)) {
      const blue = sampleTracks('1111111111aaaaaaaaaa').map((t, i) => ({ ...t, album: 'Blue', album_uri: 'spotify:album:1111111111aaaaaaaaaa', img: null, added: 1735732800 + i * 86400 }))
      this.mixSongs.set(id, id.startsWith('newmix') ? [] : blue)
    }
    return this.mixSongs.get(id)!
  }
  /** after this many more songs are added to playlists, Spotify refuses the rest (as api.php passes it on); null: never */
  refuseAddsAfter: number | null = null
  /** a niben.no from before playlists could be renamed, trimmed or reordered */
  oldNiben = false
  loginAttempts = 0
  /** query → how long spotify_search takes to answer it (ms), to test answers arriving out of order */
  readonly searchDelay = new Map<string, number>()
  /** what spotify_search was asked for (after niben trims and cuts it) */
  readonly searched: string[] = []
  /** Spotify says "too many requests" to searches (api.php passes it on as 429) */
  searchRateLimited = false
  private next = 1
  private opts: Required<FakeNibenOptions>

  constructor(opts: FakeNibenOptions = {}) {
    this.opts = {
      ownerPassword: 'owner-pw',
      users: { kari: 'kari-pw' },
      albums: [],
      mixes: sampleMixes,
      ownerAlbums: [{ id: '0000000000ownerowner', uri: 'spotify:album:0000000000ownerowner', name: "The owner's record", artist: 'Owner', year: '2000', image: null, thumb: null }],
      spotifyConnected: true,
      streaming: true,
      catalog: sampleCatalog,
      ...opts,
    }
    this.opts.users = { ...this.opts.users }
  }

  /** The account's Spotify connection is lost (or back). */
  setSpotifyConnected(on: boolean): void {
    this.opts.spotifyConnected = on
  }

  setPassword(user: string, password: string): void {
    this.opts.users[user] = password
  }

  /** Throws away every session, as PHP does after 8 h without use. */
  expireSessions(): void {
    this.sessions.clear()
  }

  handle = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const req = new Request(input, init)
    const url = new URL(req.url)
    const action = url.searchParams.get('action') ?? ''
    const post = req.method === 'POST'
    const body = post ? ((await req.json().catch(() => ({}))) as Record<string, unknown>) : null
    this.calls.push({ action, body })
    const sid = /(?:^|;\s*)niben_admin=([^;]+)/.exec(req.headers.get('cookie') ?? '')?.[1]
    const session = sid ? this.sessions.get(sid) : undefined
    const xNiben = req.headers.get('x-niben') === '1'

    const json = (data: unknown, status = 200, cookies: string[] = []): Response => {
      const headers = new Headers({ 'content-type': 'application/json' })
      for (const c of cookies) headers.append('set-cookie', c)
      return new Response(JSON.stringify(data), { status, headers })
    }
    const fail = (error: string, status = 400): Response => json({ error }, status)
    const startSession = (s: Session): Response => {
      const id = `sid${this.next++}`
      this.sessions.set(id, s)
      return json(
        s.uid === 1 ? { admin: true } : { ok: true, user: { id: s.uid, username: s.username, owner: false } },
        200,
        [
          `niben_admin=${id}; path=/; secure; HttpOnly; SameSite=Lax`,
          'niben_room=deleted; expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; path=/',
          `niben_r=${s.uid}; path=/; SameSite=Lax`,
        ],
      )
    }
    const requireUser = (): Session | Response => {
      if (!session) return fail('Du må logge inn.', 401)
      if (!xNiben) return fail('Ugyldig forespørsel.', 403)
      return session
    }

    switch (action) {
      case 'me':
        return json({ admin: session?.uid === 1, user: session ? { username: session.username } : null })
      case 'login': {
        if (!post) return fail('Bruk POST.', 405)
        if (!xNiben) return fail('Ugyldig forespørsel.', 403)
        this.loginAttempts++
        if (body?.password !== this.opts.ownerPassword) return fail('Feil passord.', 401)
        return startSession({ uid: 1, username: 'owner' })
      }
      case 'user_login': {
        if (!post) return fail('Bruk POST.', 405)
        if (!xNiben) return fail('Ugyldig forespørsel.', 403)
        this.loginAttempts++
        const name = String(body?.username ?? '')
        if (this.opts.users[name] === undefined || this.opts.users[name] !== body?.password) return fail('Feil brukernavn eller passord.', 401)
        return startSession({ uid: 2, username: name })
      }
      case 'logout':
        if (sid) this.sessions.delete(sid)
        return json({ admin: false }, 200, ['niben_room=deleted; expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; path=/'])
      case 'spotify_public': {
        // like room_resolve(): the session's own room, else the owner's (room 1)
        const room = session?.uid ?? 1
        if (!this.opts.spotifyConnected) return json({ room, configured: true, connected: false })
        return json({ room, configured: true, connected: true, albums: room === 1 ? this.opts.ownerAlbums : this.opts.albums, playlists: room === 1 ? [] : this.opts.mixes })
      }
      case 'spotify_token': {
        if (!post) return fail('Bruk POST.', 405)
        const s = requireUser()
        if (s instanceof Response) return s
        if (!this.opts.spotifyConnected) return fail('Spotify er ikke koblet til.', 401)
        return json({ token: `tok-${s.username}`, expires: 0, streaming: this.opts.streaming })
      }
      case 'spotify_play': {
        if (!post) return fail('Bruk POST.', 405)
        const s = requireUser()
        if (s instanceof Response) return s
        const uri = String(body?.uri ?? '')
        if (!/^spotify:(album|playlist|track):[A-Za-z0-9]{10,40}$/.test(uri)) return fail('Ugyldig Spotify-lenke.')
        const track = body?.track === undefined ? undefined : String(body.track)
        if (track !== undefined && !/^spotify:track:[A-Za-z0-9]{10,40}$/.test(track)) return fail('Ugyldig låt.')
        this.plays.push({ uri, device: String(body?.device ?? ''), ...(track ? { track } : {}) })
        return json({ ok: true })
      }
      case 'spotify_control':
      case 'spotify_repeat': {
        if (!post) return fail('Bruk POST.', 405)
        const s = requireUser()
        if (s instanceof Response) return s
        if (action === 'spotify_repeat' && !['off', 'context', 'track'].includes(String(body?.state))) return fail('Ugyldig valg.')
        const op = String(body?.op ?? '')
        if (action === 'spotify_control' && !['shuffle', 'seek', 'next', 'previous'].includes(op)) return fail('Ukjent handling.')
        if (action === 'spotify_control' && ['seek', 'next', 'previous'].includes(op) && this.lockedUntil > Date.now() / 1000) {
          return json({ error: 'Låst – hør ferdig', lock_until: this.lockedUntil }, 423)
        }
        this.controls.push({ action, ...body })
        return json({ ok: true })
      }
      case 'spotify_save':
      case 'spotify_unsave': {
        if (!post) return fail('Bruk POST.', 405)
        const s = requireUser()
        if (s instanceof Response) return s
        const uri = String(body?.uri ?? '')
        const m = /^spotify:album:([A-Za-z0-9]{10,40})$/.exec(uri)
        if (!m) return fail('Ugyldig album.')
        if (action === 'spotify_unsave') this.opts.albums = this.opts.albums.filter((a) => a.uri !== uri)
        else if (!this.opts.albums.some((a) => a.uri === uri)) {
          const known = this.opts.catalog.albums.find((a) => a.uri === uri)
          this.opts.albums = [...this.opts.albums, known ? { ...known } : { id: m[1]!, uri, name: 'A saved one', artist: 'Someone New', year: '2020', image: null, thumb: null }]
        }
        return json({ ok: true })
      }
      case 'spotify_playlist_create':
      case 'spotify_playlist_add':
      case 'spotify_playlist_rename':
      case 'spotify_playlist_remove':
      case 'spotify_playlist_move': {
        if (!post) return fail('Bruk POST.', 405)
        if (this.oldNiben && action !== 'spotify_playlist_create' && action !== 'spotify_playlist_add') return fail('Ukjent handling.', 404)
        const s = requireUser()
        if (s instanceof Response) return s
        this.mixChanges.push({ action, ...body })
        if (action === 'spotify_playlist_create') {
          const name = String(body?.name ?? '').trim()
          if (!name) return fail('Gi spillelisten et navn.')
          const id = `newmix${String(this.mixChanges.length).padStart(14, '0')}`
          this.opts.mixes = [...this.opts.mixes, { id, uri: `spotify:playlist:${id}`, name, owner: 'kari', editable: true, image: null, thumb: null, count: 0 }]
          return json({ ok: true, uri: `spotify:playlist:${id}`, name })
        }
        const mixId = String(body?.playlist ?? '').split(':')[2] ?? ''
        if (action === 'spotify_playlist_rename') {
          const m = this.opts.mixes.find((x) => x.uri === body?.playlist)
          if (m) m.name = String(body?.name)
        } else if (action === 'spotify_playlist_add') {
          if (this.refuseAddsAfter !== null && this.refuseAddsAfter-- <= 0) return fail('Spotify svarte med feil (500).', 502)
          const song = sampleTracks('1111111111aaaaaaaaaa').find((t) => t.uri === body?.uri)
          if (song) this.mixSongs.set(mixId, [...this.songsOf(mixId), { ...song, album: 'Blue', album_uri: 'spotify:album:1111111111aaaaaaaaaa', img: null, added: Math.floor(Date.now() / 1000) }])
        } else if (action === 'spotify_playlist_remove') {
          this.mixSongs.set(mixId, this.songsOf(mixId).filter((t) => t.uri !== body?.uri))
        } else if (action === 'spotify_playlist_move') {
          const list = [...this.songsOf(mixId)]
          const [it] = list.splice(Number(body?.from), 1)
          if (it) list.splice(Number(body?.to), 0, it)
          this.mixSongs.set(mixId, list)
        }
        return json({ ok: true })
      }
      case 'myqueue_get': {
        const s = requireUser()
        if (s instanceof Response) return s
        return json({ items: this.myQueue })
      }
      case 'myqueue_set': {
        if (!post) return fail('Bruk POST.', 405)
        const s = requireUser()
        if (s instanceof Response) return s
        const keep = ['uri', 'name', 'artist', 'img', 'ms', 'album_uri', 'album', 'album_image', 'no', 'disc']
        const items = Array.isArray(body?.items) ? (body.items as Record<string, unknown>[]) : []
        this.myQueue = items.filter((t) => typeof t?.uri === 'string').map((t) => Object.fromEntries(keep.filter((k) => t[k] !== undefined && t[k] !== null).map((k) => [k, t[k]])))
        return json({ ok: true, count: this.myQueue.length })
      }
      case 'myqueue_send': {
        // like api.php: hand Spotify the song once, however many devices ask
        if (!post) return fail('Bruk POST.', 405)
        const s = requireUser()
        if (s instanceof Response) return s
        const uri = String(body?.uri ?? '')
        const after = String(body?.after ?? '')
        if (!/^spotify:track:[A-Za-z0-9]{10,40}$/.test(uri)) return fail('Ugyldig låt.')
        const l = this.lastSent
        if (l && l.uri === uri && l.after === after && Date.now() / 1000 - l.t < 1500) return json({ ok: true, already: true })
        this.lastSent = { uri, after, t: Date.now() / 1000 }
        this.enqueued.push(uri)
        return json({ ok: true })
      }
      case 'spotify_tracks': {
        // like api.php: anyone may ask, but outside your own room only albums in that room's library are known
        const id = url.searchParams.get('id') ?? ''
        const type = url.searchParams.get('type')
        if ((type !== 'album' && type !== 'playlist') || !/^[A-Za-z0-9]{10,40}$/.test(id)) return fail('Ugyldig forespørsel.')
        // in your own room anything on Spotify opens (what search found); Spotify's own 404 comes back as `hidden`
        const ownRoom = !!session
        if (type === 'playlist') {
          const known = this.opts.mixes.some((m) => m.id === id) || (ownRoom && this.opts.catalog.playlists.some((m) => m.id === id))
          if (!known) return ownRoom ? json({ hidden: true, tracks: [] }) : fail('Ukjent spilleliste.', 404)
          // a mix of Blue's songs, as api.php passes them on (with album and the date each was added)
          return json({ tracks: this.songsOf(id) })
        }
        const room = session?.uid ?? 1
        const known = (room === 1 ? this.opts.ownerAlbums : this.opts.albums).some((a) => a.id === id) || (ownRoom && this.opts.catalog.albums.some((a) => a.id === id))
        if (!known) return ownRoom ? json({ hidden: true, tracks: [] }) : fail('Ukjent album.', 404)
        const trouble = this.trackTrouble.get(id)
        if (trouble === 'error') return json({ tracks: [], error: true })
        if (trouble === 'hidden') return json({ hidden: true, tracks: [] })
        if (trouble === 'partial') return json({ tracks: sampleTracks(id).slice(0, 2), partial: true })
        return json({ tracks: sampleTracks(id) })
      }
      case 'spotify_search': {
        // like api.php: only in your own room (it spends the app's quota); under two letters, nothing (and no artists key)
        if (!session) return fail('Logg inn for å søke i hele Spotify.', 401)
        const asked = (url.searchParams.get('q') ?? '').trim()
        if ([...asked].length < 2) return json({ albums: [], tracks: [], playlists: [] })
        const q = [...asked].slice(0, 100).join('') // (mb_substr($q, 0, 100))
        this.searched.push(q)
        const delay = this.searchDelay.get(q)
        if (delay) await new Promise((ok) => setTimeout(ok, delay))
        if (this.searchRateLimited) return fail('For mange søk – vent litt.', 429)
        // (no Spotify token: Spotify answers 401, which api.php turns into this)
        if (!this.opts.spotifyConnected) return json({ error: 'Spotify-tilkoblingen har gått ut. Koble til på nytt.', code: 'reconnect' }, 409)
        const has = (...fields: unknown[]): boolean => fields.some((f) => typeof f === 'string' && f.toLowerCase().includes(q.toLowerCase()))
        const c = this.opts.catalog
        return json({
          albums: c.albums.filter((a) => has(a.name, a.artist)).slice(0, 10).map((a) => ({ id: a.id, uri: a.uri, name: a.name, artist: a.artist, year: a.year, image: a.image, image_large: a.image, thumb: a.thumb, url: null, tracks: 6 })),
          tracks: c.tracks.filter((t) => has(t.name, t.artist, t.album)).slice(0, 10),
          playlists: c.playlists.filter((p) => has(p.name, p.owner)).slice(0, 8).map((p) => ({ id: p.id, uri: p.uri, name: p.name, owner: p.owner, image: p.image, thumb: p.thumb, count: p.count, url: null })),
          artists: c.artists.filter((a) => has(a.name)).slice(0, 6).map((a) => ({ ...a, genres: [] })),
        })
      }
      default:
        return fail('Ukjent handling.', 404)
    }
  }
}

export const sampleAlbums: FakeAlbum[] = [
  { id: '1111111111aaaaaaaaaa', uri: 'spotify:album:1111111111aaaaaaaaaa', name: 'Blue', artist: 'Joni Mitchell', artist_id: 'artist00jonimitchel', year: '1971', image: null, thumb: null },
  { id: '2222222222bbbbbbbbbb', uri: 'spotify:album:2222222222bbbbbbbbbb', name: 'Abbey Road', artist: 'The Beatles', year: '1969', image: null, thumb: null },
  { id: '3333333333cccccccccc', uri: 'spotify:album:3333333333cccccccccc', name: 'Kind of Blue', artist: 'Miles Davis', year: '1959', image: null, thumb: null },
]

/** Six songs per album, with Spotify's fields as api.php passes them on (sp_track). */
export function sampleTracks(albumId: string) {
  return [1, 2, 3, 4, 5, 6].map((n) => ({
    uri: `spotify:track:${albumId.slice(0, 16)}${String(n).padStart(4, '0')}`,
    name: `Song ${n}`,
    artist: 'Someone',
    artist_id: 'artist0000someone01',
    ms: 180000 + n * 1000,
    n,
    disc: 1,
    img: null,
  }))
}

export const sampleMixes: FakeMix[] = [
  { id: '9999999999mixmixmixx', uri: 'spotify:playlist:9999999999mixmixmixx', name: 'Sunday', owner: 'kari', editable: true, image: null, thumb: null, count: 6 },
  { id: '8888888888theirsthei', uri: 'spotify:playlist:8888888888theirsthei', name: 'Their hits', owner: 'Spotify', editable: false, image: null, thumb: null, count: 50 },
  { id: '7777777777roadtripro', uri: 'spotify:playlist:7777777777roadtripro', name: 'Road trip', owner: 'kari', editable: true, image: null, thumb: null, count: 12 },
]

/** A song as spotify_search hands it over: sp_track() plus its album's fields. */
function searchTrack(t: ReturnType<typeof sampleTracks>[number], album: FakeAlbum, name = t.name, artist = album.artist) {
  return { ...t, name, artist, img: album.thumb, album: album.name, album_uri: album.uri, album_id: album.id, album_artist: album.artist, album_image: album.image, album_image_large: album.image, album_url: null }
}

const blueLines: FakeAlbum = { id: '4444444444dddddddddd', uri: 'spotify:album:4444444444dddddddddd', name: 'Blue Lines', artist: 'Massive Attack', year: '1991', image: null, thumb: null }
const blueTrain: FakeAlbum = { id: '5555555555eeeeeeeeee', uri: 'spotify:album:5555555555eeeeeeeeee', name: 'Blue Train', artist: 'John Coltrane', year: '1958', image: null, thumb: null }

/** "All of Spotify" for the fake: Blue (yours), two albums that aren't, some artists and mixes. */
export const sampleCatalog: FakeCatalog = {
  albums: [sampleAlbums[0]!, blueLines, blueTrain, sampleAlbums[2]!],
  tracks: [
    searchTrack(sampleTracks(blueTrain.id)[0]!, blueTrain, 'Blue Train'),
    searchTrack(sampleTracks(blueLines.id)[0]!, blueLines, 'Blue Lines'),
    ...sampleTracks(sampleAlbums[0]!.id).slice(0, 4).map((t) => searchTrack(t, sampleAlbums[0]!)),
    searchTrack(sampleTracks(blueTrain.id)[1]!, blueTrain, 'Moment\'s Notice'),
  ],
  artists: [
    { id: 'artist000bluenile00', name: 'The Blue Nile', image: null },
    { id: 'artist00jonimitchel', name: 'Joni Mitchell', image: null },
    { id: 'artist000coltrane00', name: 'John Coltrane', image: null },
  ],
  playlists: [
    { id: '6666666666bluemonday', uri: 'spotify:playlist:6666666666bluemonday', name: 'Blue Monday', owner: 'Spotify', editable: false, image: null, thumb: null, count: 40 },
    { id: '9999999999mixmixmixx', uri: 'spotify:playlist:9999999999mixmixmixx', name: 'Sunday', owner: 'kari', editable: false, image: null, thumb: null, count: 6 },
  ],
}
