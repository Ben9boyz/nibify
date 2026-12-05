import { beforeEach, describe, expect, it } from 'vitest'
import { NibenClient, type SessionStore } from '../src/main/niben'
import { memoryStore } from './memoryStore'
import { FakeNiben, sampleAlbums, sampleCatalog } from './fakeNiben'

const BASE = 'https://niben.test'

function setup(opts: ConstructorParameters<typeof FakeNiben>[0] = {}, store: SessionStore = memoryStore()) {
  const server = new FakeNiben({ albums: sampleAlbums, ...opts })
  const client = new NibenClient({ base: BASE, fetch: server.handle, store })
  return { server, client, store }
}

describe('logging in', () => {
  it('logs a user in with user_login and knows who they are', async () => {
    const { client, server } = setup()
    expect(await client.login('kari', 'kari-pw')).toEqual({ ok: true, value: { username: 'kari' } })
    expect(server.calls.at(-1)).toMatchObject({ action: 'user_login', body: { username: 'kari', password: 'kari-pw' } })
    expect(await client.account()).toEqual({ ok: true, value: { username: 'kari' } })
  })

  it('logs the owner in with an empty username through the admin login', async () => {
    const { client, server } = setup()
    expect((await client.login('', 'owner-pw')).ok).toBe(true)
    expect(server.calls.at(-1)?.action).toBe('login')
  })

  it("passes the server's message on a wrong password and keeps nothing", async () => {
    const { client, store } = setup()
    expect(await client.login('kari', 'nope')).toEqual({ ok: false, error: 'Feil brukernavn eller passord.', code: 'http_401' })
    expect(store.load()).toBeNull()
  })

  it('is logged out before anyone logs in', async () => {
    const { client } = setup()
    expect(await client.account()).toEqual({ ok: true, value: null })
  })
})

describe('the session lasts', () => {
  let store: SessionStore
  beforeEach(() => {
    store = memoryStore()
  })

  it('survives an app restart: a new client on the same store is still logged in', async () => {
    const server = new FakeNiben()
    await new NibenClient({ base: BASE, fetch: server.handle, store }).login('kari', 'kari-pw')
    const again = new NibenClient({ base: BASE, fetch: server.handle, store })
    expect(await again.account()).toEqual({ ok: true, value: { username: 'kari' } })
    expect(server.loginAttempts).toBe(1)
  })

  it('logs in again by itself, once, when the server session has run out', async () => {
    const { client, server } = setup({}, store)
    await client.login('kari', 'kari-pw')
    server.expireSessions()
    expect(await client.spotifyToken()).toEqual({ ok: true, value: { token: 'tok-kari', streaming: true } })
    expect(server.loginAttempts).toBe(2)
  })

  it('notices a run-out session when asked who is logged in', async () => {
    const { client, server } = setup({}, store)
    await client.login('kari', 'kari-pw')
    server.expireSessions()
    expect(await client.account()).toEqual({ ok: true, value: { username: 'kari' } })
  })

  it('without a place to keep the password, a run-out session after a restart means logged out', async () => {
    const noSecrets = memoryStore({ canKeepSecrets: false })
    const server = new FakeNiben()
    await new NibenClient({ base: BASE, fetch: server.handle, store: noSecrets }).login('kari', 'kari-pw')
    expect(noSecrets.load()?.credentials).toBeNull()
    server.expireSessions()
    const again = new NibenClient({ base: BASE, fetch: server.handle, store: noSecrets })
    expect(await again.account()).toEqual({ ok: true, value: null })
    expect(server.loginAttempts).toBe(1)
  })

  it('does not keep retrying when the saved password stopped working', async () => {
    const { client, server } = setup({}, store)
    await client.login('kari', 'kari-pw')
    server.expireSessions()
    server.setPassword('kari', 'changed-on-niben.no')
    const r = await client.spotifyToken()
    expect(r.ok).toBe(false)
    expect(server.loginAttempts).toBe(2)
  })

  it('logging out forgets the session and the password', async () => {
    const { client } = setup({}, store)
    await client.login('kari', 'kari-pw')
    await client.logout()
    expect(store.load()).toBeNull()
    expect(await client.account()).toEqual({ ok: true, value: null })
  })
})

describe('albums', () => {
  it('lists the saved albums A–Z by artist, ignoring a leading "The"', async () => {
    const { client } = setup()
    await client.login('kari', 'kari-pw')
    const r = await client.library()
    expect(r.ok && r.value.albums.map((a) => a.artist)).toEqual(['The Beatles', 'Joni Mitchell', 'Miles Davis'])
  })

  it("never shows the owner's albums after the session lapsed: logs in again and lists your own", async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.expireSessions()
    const r = await client.library()
    expect(r.ok && r.value.albums.map((a) => a.name)).toEqual(['Abbey Road', 'Blue', 'Kind of Blue'])
    expect(server.loginAttempts).toBe(2)
  })

  it("refuses to show someone else's albums when logging in again fails", async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.expireSessions()
    server.setPassword('kari', 'changed-on-niben.no')
    expect(await client.library()).toMatchObject({ ok: false, code: 'session_lost' })
  })

  it('says so when the niben account has no Spotify connected', async () => {
    const { client } = setup({ spotifyConnected: false })
    await client.login('kari', 'kari-pw')
    expect(await client.library()).toMatchObject({ ok: false, code: 'spotify_not_connected' })
  })
})

describe('album songs', () => {
  it("lists an album's songs with their numbers and lengths", async () => {
    const { client } = setup()
    await client.login('kari', 'kari-pw')
    const r = await client.tracks('album', '1111111111aaaaaaaaaa')
    expect(r.ok && r.value.complete).toBe(true)
    expect(r.ok && r.value.tracks.length).toBe(6)
    expect(r.ok && r.value.tracks[0]).toEqual({ uri: 'spotify:track:1111111111aaaaaa0001', name: 'Song 1', artist: 'Someone', artistId: 'artist0000someone01', album: null, albumUri: null, image: null, added: null, ms: 181000, n: 1, disc: 1 })
  })

  it("reports a failed load as a failure, though api.php answers it with HTTP 200", async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.trackTrouble.set('1111111111aaaaaaaaaa', 'error')
    expect(await client.tracks('album', '1111111111aaaaaaaaaa')).toMatchObject({ ok: false, code: 'tracks_unavailable' })
  })

  it('says so when Spotify hides an album (not available where you are)', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.trackTrouble.set('1111111111aaaaaaaaaa', 'hidden')
    expect(await client.tracks('album', '1111111111aaaaaaaaaa')).toMatchObject({ ok: false, code: 'not_available' })
  })

  it('marks a list that only came back in part as incomplete', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.trackTrouble.set('1111111111aaaaaaaaaa', 'partial')
    const r = await client.tracks('album', '1111111111aaaaaaaaaa')
    expect(r.ok && r.value).toMatchObject({ complete: false })
    expect(r.ok && r.value.tracks.length).toBe(2)
  })

  it('a 404 after the session lapsed logs in again and tries once more', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.expireSessions()
    expect((await client.tracks('album', '1111111111aaaaaaaaaa')).ok).toBe(true)
    expect(server.loginAttempts).toBe(2)
  })

  it("an album Spotify doesn't have says so, without logging in again", async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    expect(await client.tracks('album', '9999999999nosuchalbum')).toMatchObject({ ok: false, code: 'not_available' })
    expect(server.loginAttempts).toBe(1)
  })

  it('opens an album found by search that is not in the library', async () => {
    const { client } = setup()
    await client.login('kari', 'kari-pw')
    const r = await client.tracks('album', '5555555555eeeeeeeeee')
    expect(r.ok && r.value.tracks.length).toBe(6)
  })
})

describe('playing', () => {
  it('plays an album from a chosen song on', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    await client.play('spotify:album:1111111111aaaaaaaaaa', 'dev123', 'spotify:track:1111111111aaaaaa0003')
    expect(server.plays).toEqual([{ uri: 'spotify:album:1111111111aaaaaaaaaa', device: 'dev123', track: 'spotify:track:1111111111aaaaaa0003' }])
  })

  it('asks the server to play an album on the in-app device', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    expect(await client.play('spotify:album:1111111111aaaaaaaaaa', 'dev123')).toEqual({ ok: true, value: null })
    expect(server.plays).toEqual([{ uri: 'spotify:album:1111111111aaaaaaaaaa', device: 'dev123' }])
  })

  it('sends X-Niben on every request (the server refuses writes without it)', async () => {
    const seen: (string | null)[] = []
    const server = new FakeNiben()
    const client = new NibenClient({
      base: BASE,
      store: memoryStore(),
      fetch: (input, init) => {
        seen.push(new Headers(init?.headers).get('x-niben'))
        return server.handle(input, init)
      },
    })
    await client.login('kari', 'kari-pw')
    await client.play('spotify:album:1111111111aaaaaaaaaa', 'd')
    expect(seen.every((h) => h === '1')).toBe(true)
  })

  it('does not log in again for a 401 that is not about the session (Spotify not connected)', async () => {
    const { client, server } = setup({ spotifyConnected: false })
    await client.login('kari', 'kari-pw')
    expect(await client.spotifyToken()).toMatchObject({ ok: false, code: 'http_401' })
    expect(server.loginAttempts).toBe(1)
  })

  it('passes on whether the Spotify connection allows in-app playback', async () => {
    const { client } = setup({ streaming: false })
    await client.login('kari', 'kari-pw')
    expect(await client.spotifyToken()).toMatchObject({ ok: true, value: { streaming: false } })
  })
})

describe('shuffle and repeat', () => {
  it('turns shuffle on and off through spotify_control', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    expect(await client.setShuffle(true)).toEqual({ ok: true, value: null })
    await client.setShuffle(false)
    expect(server.controls).toEqual([
      { action: 'spotify_control', op: 'shuffle', state: true },
      { action: 'spotify_control', op: 'shuffle', state: false },
    ])
  })

  it('sets repeat to off, the whole record, or one song', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    for (const mode of ['context', 'track', 'off'] as const) expect((await client.setRepeat(mode)).ok).toBe(true)
    expect(server.controls.map((c) => c.state)).toEqual(['context', 'track', 'off'])
  })
})

describe('mixes (Spotify playlists)', () => {
  const MIX = 'spotify:playlist:9999999999mixmixmixx'

  it('come with the library: mine first (editable), A–Z', async () => {
    const { client } = setup()
    await client.login('kari', 'kari-pw')
    const r = await client.library()
    expect(r.ok && r.value.mixes.map((m) => `${m.name}:${m.editable}`)).toEqual(['Road trip:true', 'Sunday:true', 'Their hits:false'])
  })

  it("list their songs with album, cover and the date each was added", async () => {
    const { client } = setup()
    await client.login('kari', 'kari-pw')
    const r = await client.tracks('playlist', '9999999999mixmixmixx')
    expect(r.ok && r.value.tracks[0]).toMatchObject({ name: 'Song 1', album: 'Blue', albumUri: 'spotify:album:1111111111aaaaaaaaaa', added: 1735732800 })
  })

  it('a new mix, renamed, filled, trimmed and reordered', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    const made = await client.createMix('New mix')
    expect(made).toMatchObject({ ok: true, value: { name: 'New mix' } })
    const uri = made.ok ? made.value.uri : ''
    expect((await client.renameMix(uri, 'Night drive')).ok).toBe(true)
    expect((await client.addToMix(uri, 'spotify:track:1111111111aaaaaa0002')).ok).toBe(true)
    expect((await client.removeFromMix(MIX, 'spotify:track:1111111111aaaaaa0001')).ok).toBe(true)
    expect((await client.moveInMix(MIX, 0, 2)).ok).toBe(true)
    expect(server.mixChanges).toEqual([
      { action: 'spotify_playlist_create', name: 'New mix' },
      { action: 'spotify_playlist_rename', playlist: uri, name: 'Night drive' },
      { action: 'spotify_playlist_add', playlist: uri, uri: 'spotify:track:1111111111aaaaaa0002' },
      { action: 'spotify_playlist_remove', playlist: MIX, uri: 'spotify:track:1111111111aaaaaa0001' },
      { action: 'spotify_playlist_move', playlist: MIX, from: 0, to: 2 },
    ])
  })

  it('says plainly when niben.no is too old to change mixes', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.oldNiben = true
    expect(await client.renameMix(MIX, 'x')).toMatchObject({ ok: false, code: 'needs_niben_update' })
  })
})

describe('saving albums', () => {
  it('saves and removes an album, and the library follows', async () => {
    const { client } = setup()
    await client.login('kari', 'kari-pw')
    expect(await client.setAlbumSaved('spotify:album:3333333333cccccccccc', false)).toEqual({ ok: true, value: null })
    let r = await client.library()
    expect(r.ok && r.value.albums.map((a) => a.name)).toEqual(['Abbey Road', 'Blue'])
    await client.setAlbumSaved('spotify:album:3333333333cccccccccc', true)
    r = await client.library()
    expect(r.ok && r.value.albums.length).toBe(3)
  })

  it("keeps the artist's id with albums and songs (for Go to artist)", async () => {
    const { client } = setup()
    await client.login('kari', 'kari-pw')
    const r = await client.tracks('album', '1111111111aaaaaaaaaa')
    expect(r.ok && r.value.tracks[0]?.artistId).toBe('artist0000someone01')
  })
})

describe('the queue', () => {
  const item = { uri: 'spotify:track:1111111111aaaaaa0002', name: 'Song 2', artist: 'Joni Mitchell', ms: 182000, image: 'https://i/x.jpg', albumUri: 'spotify:album:1111111111aaaaaaaaaa' }

  it('keeps the queue on niben, in its own field names, and reads it back', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    expect(await client.queueSet([item])).toEqual({ ok: true, value: null })
    expect(server.myQueue).toEqual([{ uri: item.uri, name: 'Song 2', artist: 'Joni Mitchell', ms: 182000, img: 'https://i/x.jpg', album_image: 'https://i/x.jpg', album_uri: item.albumUri }])
    expect(await client.queueGet()).toEqual({ ok: true, value: [item] })
  })

  it('hands a song to Spotify once, however many devices ask', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    expect(await client.queueSend(item.uri, 'spotify:track:1111111111aaaaaa0001')).toEqual({ ok: true, value: { already: false } })
    expect(await client.queueSend(item.uri, 'spotify:track:1111111111aaaaaa0001')).toEqual({ ok: true, value: { already: true } })
    expect(server.enqueued).toEqual([item.uri])
  })
})

describe('seeking and skipping', () => {
  it('go through niben, so its listening lock applies', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    await client.control('seek', 61000)
    await client.control('next')
    await client.control('previous')
    expect(server.controls).toEqual([
      { action: 'spotify_control', op: 'seek', ms: 61000 },
      { action: 'spotify_control', op: 'next' },
      { action: 'spotify_control', op: 'previous' },
    ])
  })

  it('pass on the lock when a record is locked', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.lockedUntil = Date.now() / 1000 + 600
    expect(await client.control('next')).toMatchObject({ ok: false, code: 'http_423' })
    expect(server.controls).toEqual([])
  })
})

describe('when the server misbehaves', () => {
  it('turns a non-JSON reply into a readable error', async () => {
    const client = new NibenClient({ base: BASE, store: memoryStore(), fetch: async () => new Response('<h1>Bad gateway</h1>', { status: 502 }) })
    expect(await client.library()).toEqual({ ok: false, error: 'The niben server gave an unexpected answer (HTTP 502).', code: 'bad_reply' })
  })

  it('reports being offline', async () => {
    const client = new NibenClient({ base: BASE, store: memoryStore(), fetch: async () => { throw new TypeError('fetch failed') } })
    expect(await client.library()).toEqual({ ok: false, error: "Can't reach the niben server. Check your connection.", code: 'offline' })
  })
})

describe('a server that never answers', () => {
  it('gives up after a while instead of loading forever', async () => {
    const client = new NibenClient({
      base: BASE,
      store: memoryStore(),
      timeoutMs: 50,
      fetch: (_input, init) => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
    })
    expect(await client.library()).toEqual({ ok: false, error: 'niben took too long to answer. Try again.', code: 'timeout' })
  })
})

describe('search', () => {
  it('finds songs, artists, albums and mixes on all of Spotify, in our own shapes', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    const r = await client.search('  blue ')
    expect(server.calls.at(-1)?.action).toBe('spotify_search')
    if (!r.ok) throw new Error(r.error)
    expect(r.value.query).toBe('blue')
    expect(r.value.artists.map((a) => a.name)).toEqual(['The Blue Nile'])
    expect(r.value.albums.map((a) => a.name)).toEqual(['Blue', 'Blue Lines', 'Blue Train', 'Kind of Blue'])
    expect(r.value.albums[2]).toEqual({ id: '5555555555eeeeeeeeee', uri: 'spotify:album:5555555555eeeeeeeeee', name: 'Blue Train', artist: 'John Coltrane', artistId: null, year: '1958', image: null, thumb: null })
    expect(r.value.songs[0]).toMatchObject({ name: 'Blue Train', artist: 'John Coltrane', album: 'Blue Train', albumUri: 'spotify:album:5555555555eeeeeeeeee', uri: 'spotify:track:5555555555eeeeee0001' })
    expect(r.value.mixes.map((m) => [m.name, m.editable])).toEqual([['Blue Monday', false]])
  })

  it('leaves out a song Spotify lists twice (one key per song on screen)', async () => {
    const twice = { ...sampleCatalog, tracks: [sampleCatalog.tracks[0]!, sampleCatalog.tracks[0]!, sampleCatalog.tracks[1]!] }
    const { client } = setup({ catalog: twice })
    await client.login('kari', 'kari-pw')
    const r = await client.search('blue')
    expect(r.ok && r.value.songs.map((t) => t.name)).toEqual(['Blue Train', 'Blue Lines'])
  })

  it('asks nothing for under two letters', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    const calls = server.calls.length
    expect(await client.search(' b ')).toEqual({ ok: true, value: { query: 'b', songs: [], artists: [], albums: [], mixes: [] } })
    expect(server.calls.length).toBe(calls)
  })

  it('logs in again when the session lapsed, then searches', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.expireSessions()
    const r = await client.search('coltrane')
    expect(r.ok && r.value.artists.map((a) => a.name)).toEqual(['John Coltrane'])
    expect(server.loginAttempts).toBe(2)
  })

  it('a lapsed Spotify connection comes back as niben says it (409)', async () => {
    const { client } = setup({ spotifyConnected: false })
    await client.login('kari', 'kari-pw')
    expect(await client.search('blue')).toEqual({ ok: false, error: 'Spotify-tilkoblingen har gått ut. Koble til på nytt.', code: 'http_409' })
  })

  it('too many searches come back as niben says it (429)', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    server.searchRateLimited = true
    expect(await client.search('blue')).toEqual({ ok: false, error: 'For mange søk – vent litt.', code: 'http_429' })
  })

  it('counts letters, not bytes, and searches for at most 100 of them', async () => {
    const { client, server } = setup()
    await client.login('kari', 'kari-pw')
    expect((await client.search('øy')).ok).toBe(true)
    expect(server.searched.at(-1)).toBe('øy')
    await client.search('æ'.repeat(150))
    expect(server.searched.at(-1)).toBe('æ'.repeat(100))
  })

  it("passes niben's own message on", async () => {
    const { client } = setup()
    expect(await client.search('blue')).toEqual({ ok: false, error: 'Logg inn for å søke i hele Spotify.', code: 'http_401' })
  })
})
