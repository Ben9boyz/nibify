// The real adapter against a stand-in `Spicetify` global, shaped like Spotify's.
import { createSpicetifyAdapter, readLyrics, readQueue, spicetifyReady } from '../src/spotify/spicetify';

function stubSpicetify() {
  const calls: unknown[][] = [];
  const record = (name: string) => (...args: unknown[]) => void calls.push([name, ...args]);
  const listeners: Array<(loc: unknown) => void> = [];
  const Spicetify = {
    Player: {
      data: {
        item: {
          uri: 'spotify:track:1',
          name: 'Song',
          artists: [{ name: 'Band', uri: 'spotify:artist:b' }],
          album: { name: 'Record', uri: 'spotify:album:r' },
          duration: { milliseconds: 200_000 },
          metadata: { image_xlarge_url: 'spotify:image:ab67616d0000b273' },
        },
        context: { uri: 'spotify:album:r' },
      },
      isPlaying: () => {
        throw new Error('no state yet');
      },
      getProgress: () => 1234,
      getShuffle: () => true,
      getRepeat: () => 2,
      getVolume: () => 0.7,
      getMute: () => false,
      addEventListener: record('addEventListener'),
      removeEventListener: record('removeEventListener'),
      setRepeat: record('setRepeat'),
      setVolume: record('setVolume'),
      back: record('back'),
    },
    Platform: {
      History: {
        location: { pathname: '/search' },
        replace: record('replace'),
        listen(cb: (loc: unknown) => void) {
          listeners.push(cb);
          return () => {};
        },
      },
    },
  };
  (globalThis as Record<string, unknown>).Spicetify = Spicetify;
  return { calls, visit: (loc: unknown) => listeners.forEach((l) => l(loc)) };
}

describe('the Spicetify adapter', () => {
  afterEach(() => delete (globalThis as Record<string, unknown>).Spicetify);

  it('waits until Spicetify has a player and a history', () => {
    expect(spicetifyReady()).toBe(false);
    stubSpicetify();
    expect(spicetifyReady()).toBe(true);
  });

  it('reads now playing, even before the player can say whether it plays', () => {
    stubSpicetify();
    expect(createSpicetifyAdapter().nowPlaying()).toEqual({
      track: {
        uri: 'spotify:track:1',
        name: 'Song',
        artists: [{ name: 'Band', uri: 'spotify:artist:b' }],
        album: { name: 'Record', uri: 'spotify:album:r' },
        durationMs: 200_000,
        coverUrl: 'https://i.scdn.co/image/ab67616d0000b273',
      },
      contextUri: 'spotify:album:r',
      positionMs: 1234,
      paused: true,
      shuffle: true,
      repeat: 'track',
      volume: 0.7,
      muted: false,
      liked: false,
    });
  });

  it('turns controls into Spicetify calls', () => {
    const { calls } = stubSpicetify();
    const spotify = createSpicetifyAdapter();
    spotify.previous();
    void spotify.setRepeat('context').catch(() => {});
    spotify.setVolume(3);
    spotify.replace('/accueil');
    expect(calls).toEqual([['back'], ['setRepeat', 1], ['setVolume', 1], ['replace', '/accueil']]);
  });

  it('reports page changes, whichever shape History.listen hands over', () => {
    const { visit } = stubSpicetify();
    const seen: string[] = [];
    createSpicetifyAdapter().onNavigate((p) => seen.push(p));
    visit({ pathname: '/' });
    visit({ location: { pathname: '/home' } });
    expect(seen).toEqual(['/', '/home']);
  });

  it('asks about the pages Spotify opens, not about nibify’s own', () => {
    stubSpicetify();
    const H = (globalThis as Record<string, any>).Spicetify.Platform.History;
    const opened: unknown[] = [];
    const push = (to: unknown) => void opened.push(to);
    H.push = push;
    const s = createSpicetifyAdapter();
    const off = s.guardPages((path) => path !== '/album/x');
    H.push('/album/x');
    H.push({ pathname: '/album/x', search: '?a' });
    H.push('/album/y');
    s.navigate('/album/x');
    expect(opened).toEqual(['/album/y', '/album/x']);
    off();
    expect(H.push).toBe(push);
  });

  it('asks before Spotify goes back or forward by itself, once a step, and never about its own', () => {
    stubSpicetify();
    const went: number[] = [];
    const H = (globalThis as Record<string, any>).Spicetify.Platform.History;
    H.go = (n: number) => void went.push(n);
    H.goBack = () => H.go(-1);
    H.goForward = () => H.go(1);
    const { goBack } = H;
    const s = createSpicetifyAdapter();
    const allow = vi.fn((way: number) => way > 0);
    const off = s.guardSteps(allow);
    H.goBack();
    H.go(-2);
    expect(went).toEqual([]);
    H.goForward();
    expect(went).toEqual([1]);
    expect(allow.mock.calls).toEqual([[-1], [-1], [1]]);
    s.back();
    s.backBy(3);
    expect(went).toEqual([1, -1, -3]);
    expect(allow).toHaveBeenCalledTimes(3);
    off();
    expect(H.goBack).toBe(goBack);
  });

  it('says whether you went back there, and of a page that sends you on only where it sent you', () => {
    stubSpicetify();
    const heard = new Set<(l: unknown, a: string) => void>();
    const go = (pathname: string, action: string) => heard.forEach((l) => l({ pathname }, action));
    const H = (globalThis as Record<string, any>).Spicetify.Platform.History;
    H.listen = (cb: any) => (heard.add(cb), () => heard.delete(cb));
    const s = createSpicetifyAdapter();
    // (Home: sent on by the first to hear of it, before the others have)
    s.onNavigate((p) => p === '/' && go('/accueil', 'REPLACE'));
    const seen: unknown[] = [];
    s.onNavigate((p, back) => seen.push([p, back]));
    go('/album/x', 'PUSH');
    go('/', 'PUSH');
    go('/album/x', 'POP');
    go('/', 'POP');
    expect(seen).toEqual([['/album/x', false], ['/accueil', false], ['/album/x', true], ['/accueil', true]]);
  });

  it('finds the playing song before Spicetify has filled in Player.data, and in older shapes', () => {
    stubSpicetify();
    const S = (globalThis as Record<string, any>).Spicetify;
    const item = S.Player.data.item;
    S.Player.data = null;
    S.Player.origin = { _state: { item, context: { uri: 'spotify:album:r' } } };
    expect(createSpicetifyAdapter().nowPlaying()).toMatchObject({ track: { name: 'Song' }, contextUri: 'spotify:album:r' });

    S.Player.origin = undefined;
    S.Player.data = { track: { uri: 'spotify:track:2', metadata: { title: 'Old', artist_name: 'Band', album_title: 'Rec', duration: '90000' } } };
    expect(createSpicetifyAdapter().nowPlaying().track).toMatchObject({ name: 'Old', artists: [{ name: 'Band' }], durationMs: 90_000 });

    S.Player.data = null;
    S.Player.getDuration = () => 120_000;
    S.Queue = { track: { contextTrack: { uri: 'spotify:track:3', metadata: { title: 'Queued' } } } };
    expect(createSpicetifyAdapter().nowPlaying().track).toMatchObject({ name: 'Queued', durationMs: 120_000 });
  });

  it("reads Spotify's queue: what was queued apart from what the album plays next", () => {
    const q = readQueue([
      { contextTrack: { uri: 'spotify:track:a', uid: 'u1', metadata: { title: 'A' } }, provider: 'queue' },
      { contextTrack: { uri: 'spotify:track:a', uid: 'u2', metadata: { title: 'A' } }, provider: 'queue' },
      { contextTrack: { uri: 'spotify:track:b', uid: 'u3', metadata: { title: 'B' } }, provider: 'context' },
      { contextTrack: { uri: 'spotify:delimiter', uid: 'd' }, provider: 'context' },
      { uri: 'spotify:track:c', uid: 'u4', metadata: { title: 'C' }, provider: 'autoplay' },
    ]);
    expect(q.queued.map((e) => e.uid)).toEqual(['u1', 'u2']);
    expect(q.nextFrom.map((e) => e.track.name)).toEqual(['B', 'C']);
  });

  it('names for the Report what this Spotify is missing and what goes without it, and how the queue reads', () => {
    stubSpicetify();
    const S = (globalThis as Record<string, any>).Spicetify;
    class PlayerAPI { reorderQueue() {} clearQueue() {} }
    S.Platform.PlayerAPI = new PlayerAPI();
    S.addToQueue = () => {};
    S.Queue = { nextTracks: ['u1', 'u1', 'u2'].map((uid) => ({ contextTrack: { uri: 'spotify:track:a', uid, metadata: { title: 'A' } }, provider: 'queue' })) };
    const { missing, queue } = createSpicetifyAdapter().needsReport();
    expect(missing).toContain('Platform.PlaylistAPI.remove (songs out of playlists, and Undo of songs put in)');
    expect(missing.join()).not.toMatch(/reorderQueue|addToQueue/);
    expect(queue).toBe('3 queued (2 with an id of their own), 0 after; ways: clearQueue, reorderQueue');
    const spotify = createSpicetifyAdapter();
    delete S.Platform;
    expect(spotify.needsReport().missing.length).toBeGreaterThan(10);
  });

  it('says what is in the library, and hears it change, here or in Spotify', async () => {
    stubSpicetify();
    const heard: Record<string, () => void> = {};
    const events = { addListener: vi.fn((name: string, cb: () => void) => (heard[name] = cb)), removeListener: vi.fn() };
    const contains = vi.fn(async (...uris: string[]): Promise<unknown> => uris.map((u) => u.endsWith('a')));
    (globalThis as Record<string, any>).Spicetify.Platform.LibraryAPI = { contains, add: vi.fn(async () => {}), remove: vi.fn(async () => {}), getEvents: () => events };
    const s = createSpicetifyAdapter();
    expect(await s.inLibrary(['spotify:track:a', 'spotify:album:b'])).toEqual([true, false]);
    const cb = vi.fn();
    const off = s.onLibraryChange(cb);
    heard.update!();
    await s.setLiked('spotify:album:b', true);
    expect(cb).toHaveBeenCalledTimes(2);
    off();
    await s.setLiked('spotify:album:b', false);
    expect(cb).toHaveBeenCalledTimes(2);
    expect(events.removeListener).toHaveBeenCalled();
    contains.mockResolvedValueOnce(undefined);
    await expect(s.inLibrary(['spotify:track:a'])).rejects.toThrow();
  });

  it('gives the songs liked last, newest first, without what no longer plays', async () => {
    stubSpicetify();
    const song = (n: string, day: number, more = {}) => ({ uri: `spotify:track:${n}`, addedAt: `2026-01-0${day}T00:00:00Z`, ...more });
    const getTracks = vi.fn(async () => ({ items: [song('old', 1), song('new', 3), song('gone', 4, { isPlayable: false }), song('mid', 2), { uri: 'spotify:local:x' }] }));
    (globalThis as Record<string, any>).Spicetify.Platform.LibraryAPI = { getTracks };
    expect(await createSpicetifyAdapter().newestLiked(2)).toEqual(['spotify:track:new', 'spotify:track:mid']);
    expect(getTracks).toHaveBeenCalledWith(expect.objectContaining({ limit: 2, offset: 0 }));
  });

  it('jumps by taking everything ahead out of the queue, then skipping', async () => {
    const { calls } = stubSpicetify();
    const S = (globalThis as Record<string, any>).Spicetify;
    S.Queue = {
      nextTracks: [
        { contextTrack: { uri: 'spotify:track:a', uid: 'u1', metadata: { title: 'A' } }, provider: 'queue' },
        { contextTrack: { uri: 'spotify:track:b', uid: 'u2', metadata: { title: 'B' } }, provider: 'queue' },
        { contextTrack: { uri: 'spotify:track:a', uid: 'u3', metadata: { title: 'A' } }, provider: 'queue' },
      ],
    };
    S.removeFromQueue = async (...a: unknown[]) => void calls.push(['removeFromQueue', ...a]);
    S.Player.next = () => void calls.push(['next']);
    S.Platform.PlayerAPI = { reorderQueue: async (...a: unknown[]) => void calls.push(['reorderQueue', ...a]) };
    const spotify = createSpicetifyAdapter();
    await spotify.jumpTo('u3');
    expect(calls.slice(-2)).toEqual([
      ['removeFromQueue', [{ uri: 'spotify:track:a', uid: 'u1' }, { uri: 'spotify:track:b', uid: 'u2' }]],
      ['next'],
    ]);
    await spotify.moveInQueue('u3', 0);
    expect(calls.at(-1)).toEqual(['reorderQueue', [{ uri: 'spotify:track:a', uid: 'u3' }], { before: { uri: 'spotify:track:a', uid: 'u1' } }]);
    await spotify.moveInQueue('u1', 5);
    expect(calls.at(-1)).toEqual(['reorderQueue', [{ uri: 'spotify:track:a', uid: 'u1' }], { after: { uri: 'spotify:track:a', uid: 'u3' } }]);
    await spotify.moveInQueue(['u3', 'u2'], 0);
    expect(calls.at(-1)).toEqual(['reorderQueue', [{ uri: 'spotify:track:b', uid: 'u2' }, { uri: 'spotify:track:a', uid: 'u3' }], { before: { uri: 'spotify:track:a', uid: 'u1' } }]);
    // several at once, in one call; none of them there, none
    const before = calls.length;
    await spotify.removeFromQueue(['u1', 'u3', 'gone']);
    expect(calls.slice(before)).toEqual([['removeFromQueue', [{ uri: 'spotify:track:a', uid: 'u1' }, { uri: 'spotify:track:a', uid: 'u3' }]]]);
    await spotify.removeFromQueue('gone');
    expect(calls).toHaveLength(before + 1);
  });

  it('moves the music back to this computer as Spotify does (pullToLocal), and elsewhere by transferPlayback', async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    const state: any = { activeDevice: { id: 'other', isLocal: false }, devices: [{ id: 'me', isLocal: true }, { id: 'other', isLocal: false }] };
    const transferPlayback = vi.fn(async (id: string) => void (state.activeDevice = { id, isLocal: false }));
    s.Platform.ConnectAPI = { state, transferPlayback, pullToLocal: async () => void (state.activeDevice = { id: 'me', isLocal: true }) };
    const spotify = createSpicetifyAdapter();
    expect(spotify.playingOn()).toMatchObject({ id: 'other' });
    await spotify.transferTo('me');
    expect(transferPlayback).not.toHaveBeenCalled();
    expect(spotify.playingOn()).toBeNull();
    await spotify.transferTo('other');
    expect(transferPlayback).toHaveBeenCalledWith('other', {});
  });

  it("asks before each of Spotify's plays (PlayerAPI.play), refuses what it's told to, and lets go when stopped", async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    const played: unknown[] = [];
    const api = { play: async (...args: unknown[]) => void played.push(args) };
    s.Platform.PlayerAPI = api;
    const original = api.play;
    const spotify = createSpicetifyAdapter();
    const asked: unknown[] = [];
    const stop = spotify.guardPlays((p) => (asked.push(p), p.contextUri === 'spotify:album:ok'));
    await api.play({ uri: 'spotify:artist:no' }, {}, { skipTo: { uri: 'spotify:track:x' } });
    await api.play({ uri: 'spotify:album:ok' }, {}, {});
    expect(asked).toEqual([
      { contextUri: 'spotify:artist:no', songUri: 'spotify:track:x' },
      { contextUri: 'spotify:album:ok', songUri: null },
    ]);
    expect(played).toEqual([[{ uri: 'spotify:album:ok' }, {}, {}]]);
    // (another one asked too, with something to do first; and what's refused by one has nothing done for it)
    const did: string[] = [];
    const wrapped = api.play;
    const stopTwo = spotify.guardPlays(({ contextUri }) => async () => void did.push(`first ${contextUri}, ${played.length} played`));
    expect(api.play).toBe(wrapped);
    await api.play({ uri: 'spotify:artist:no' }, {}, {});
    await api.play({ uri: 'spotify:album:ok' }, {}, {});
    expect(did).toEqual(['first spotify:album:ok, 1 played']);
    expect(played).toHaveLength(2);
    stopTwo();
    expect(api.play).toBe(wrapped);
    stop();
    expect(api.play).toBe(original);
  });

  it('reads an album with its discs through the Web API, page by page, and plays it from a song', async () => {
    const { calls } = stubSpicetify();
    const s = (globalThis as any).Spicetify;
    const pages: Record<string, unknown> = {
      'https://api.spotify.com/v1/albums/dbl': {
        name: 'Double',
        artists: [{ name: 'Band', uri: 'spotify:artist:b' }],
        images: [{ url: 'https://i.scdn.co/image/x' }],
        tracks: { items: [{ uri: 'spotify:track:1', name: 'One', duration_ms: 1000, disc_number: 1, track_number: 1, artists: [] }], next: 'page2' },
      },
      page2: { items: [{ uri: 'spotify:track:2', name: 'Two', duration_ms: 2000, disc_number: 2, track_number: 1, artists: [] }], next: null },
    };
    s.CosmosAsync = { get: async (url: string) => pages[url] };
    s.Player.playUri = (...args: unknown[]) => void calls.push(['playUri', ...args]);
    const spotify = createSpicetifyAdapter();
    const album = await spotify.album('spotify:album:dbl');
    expect(album.name).toBe('Double');
    expect(album.songs.map((t) => [t.name, t.disc, t.n])).toEqual([['One', 1, 1], ['Two', 2, 1]]);
    expect(album.songs[1]!.album.uri).toBe('spotify:album:dbl');
    await spotify.playAlbum('spotify:album:dbl', 'spotify:track:2');
    expect(calls).toContainEqual(['playUri', 'spotify:album:dbl', {}, { skipTo: { uri: 'spotify:track:2', index: 1 } }]);
  });

  it("finds how much a playlist's songs are played: from Spotify's playlist request where it has one, else from their albums", async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    const songs = ['1', '2', '3'].map((n) => ({ uri: `spotify:track:${n}`, album: { uri: `spotify:album:${n === '3' ? 'b' : 'a'}` } }));
    const asked: string[] = [];
    const G = (list: boolean) => ({
      Definitions: { getAlbum: 'album', ...(list ? { fetchPlaylist: 'list' } : {}) },
      Request: async (def: string, vars: any) => {
        asked.push(vars.uri);
        if (def === 'list') return { data: { playlistV2: { content: { items: [{ itemV2: { data: { uri: 'spotify:track:1', playcount: '10' } } }, { itemV2: { data: { uri: 'spotify:track:2', playcount: '20' } } }] } } } };
        if (vars.uri === 'spotify:album:b') throw new Error('gone');
        return { data: { albumUnion: { tracksV2: { items: [{ track: { uri: 'spotify:track:1', playcount: '10' } }, { track: { uri: 'spotify:track:2', playcount: '20' } }] } } } };
      },
    });
    for (const list of [true, false]) {
      asked.length = 0;
      s.GraphQL = G(list);
      const spotify = createSpicetifyAdapter();
      expect([...(await spotify.playlistStreams('spotify:playlist:p', songs))]).toEqual([['spotify:track:1', 10], ['spotify:track:2', 20]]);
      expect(asked).toEqual(list ? ['spotify:playlist:p', 'spotify:album:b'] : ['spotify:album:a', 'spotify:album:b']);
      // (one Spotify has no count for isn't asked about again; and nothing is, once the playlist is closed)
      asked.length = 0;
      const odd = [{ uri: 'spotify:track:9', album: { uri: 'spotify:album:a' } }];
      if (list) continue;
      await spotify.playlistStreams('spotify:playlist:p', odd, AbortSignal.abort());
      expect(asked).toEqual([]);
      await spotify.playlistStreams('spotify:playlist:p', odd);
      await spotify.playlistStreams('spotify:playlist:p', odd);
      expect(asked).toEqual(['spotify:album:a']);
      // (how it went is in the Report, with nothing of what they're called)
      await spotify.playlistStreams('spotify:playlist:p', songs);
      asked.length = 0;
      await spotify.playlistStreams('spotify:playlist:p', songs.slice(0, 2));
      expect(asked).toEqual([]);
      const { wholeReport } = await import('../src/lib/devreport');
      expect(await wholeReport(spotify)).toMatch(/last play counts: 1 albums 0, 1 of 3 without/);
    }
  });

  it("reads an album through Spotify's own GraphQL first (getAlbum), its discs from the album when songs don't say", async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    const track = (uri: string, name: string, n: number, extra = {}) => ({ uid: uri, track: { uri, name, trackNumber: n, duration: { totalMilliseconds: 1000 * n }, artists: { items: [{ uri: 'spotify:artist:b', profile: { name: 'Band' } }] }, ...extra } });
    const asked: unknown[] = [];
    s.GraphQL = {
      Definitions: { getAlbum: { name: 'getAlbum' } },
      Request: async (def: unknown, vars: any) => {
        asked.push([def, vars.uri, vars.offset]);
        return {
          data: {
            albumUnion: {
              name: 'Loveworm',
              date: { isoString: '2019-04-26T00:00:00Z', precision: 'DAY' },
              label: 'Dirty Hit',
              artists: { items: [{ uri: 'spotify:artist:b', profile: { name: 'beabadoobee' } }] },
              coverArt: { sources: [{ url: 'https://i.scdn.co/image/small', width: 64 }, { url: 'https://i.scdn.co/image/big', width: 640 }] },
              discs: { items: [{ number: 1, tracks: { totalCount: 2 } }, { number: 2, tracks: { totalCount: 1 } }] },
              tracksV2: { totalCount: 3, items: [track('spotify:track:1', 'One', 1), track('spotify:track:2', 'Two', 2, { playcount: '84104223', contentRating: { label: 'EXPLICIT' } }), track('spotify:track:3', 'Three', 1, { playcount: '0', contentRating: { label: 'NONE' } })] },
            },
          },
        };
      },
    };
    s.CosmosAsync = { get: async () => ({}) };
    const album = await createSpicetifyAdapter().album('spotify:album:lw');
    expect(album.songs.map((t) => [t.streams, t.explicit])).toEqual([[undefined, undefined], [84104223, true], [undefined, undefined]]);
    expect(asked[0]).toEqual([{ name: 'getAlbum' }, 'spotify:album:lw', 0]);
    expect(album.name).toBe('Loveworm');
    expect([album.date, album.label]).toEqual(['2019-04-26', 'Dirty Hit']);
    expect(album.coverUrl).toBe('https://i.scdn.co/image/big');
    expect(album.artists[0]!.name).toBe('beabadoobee');
    expect(album.songs.map((t) => [t.name, t.disc, t.n, t.durationMs])).toEqual([['One', 1, 1, 1000], ['Two', 1, 2, 2000], ['Three', 2, 1, 1000]]);
  });

  it('a long album: the pages after the first are asked for all at once, and stay in order', async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    let going = 0;
    let most = 0;
    s.GraphQL = {
      Definitions: { getAlbum: { name: 'getAlbum' } },
      Request: async (_: unknown, { offset }: any) => {
        most = Math.max(most, ++going);
        await new Promise((r) => setTimeout(r, 40 - offset / 10));
        going--;
        const items = Array.from({ length: Math.min(50, 180 - offset) }, (_, i) => ({ track: { uri: `spotify:track:${offset + i}`, name: `${offset + i}`, trackNumber: offset + i + 1, discNumber: 1 } }));
        return { data: { albumUnion: { name: 'Box', tracksV2: { totalCount: 180, items } } } };
      },
    };
    const album = await createSpicetifyAdapter().album('spotify:album:box');
    expect(album.songs.map((t) => t.name)).toEqual(Array.from({ length: 180 }, (_, i) => `${i}`));
    expect(most).toBe(3);
  });

  it('an album that comes back empty is a failure, not "0 songs"', async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    s.CosmosAsync = { get: async () => ({ error: { status: 403 } }) };
    await expect(createSpicetifyAdapter().album('spotify:album:x')).rejects.toThrow();
  });

  it("reads about an artist through Spotify's GraphQL (queryArtistOverview), else nothing", async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    s.GraphQL = {
      Definitions: { queryArtistOverview: { name: 'queryArtistOverview' } },
      Request: async () => ({
        data: {
          artistUnion: {
            uri: 'spotify:artist:b',
            profile: { name: 'beabadoobee', biography: { text: 'Bea <b>Kristi</b> Laus.' } },
            stats: { monthlyListeners: 42, followers: 7, worldRank: 394 },
            visuals: {
              avatarImage: { sources: [{ url: 'https://i.scdn.co/image/s', width: 160 }, { url: 'https://i.scdn.co/image/l', width: 640 }] },
              gallery: { items: [{ sources: [{ url: 'https://i.scdn.co/image/g1', width: 960 }] }, { sources: [{ url: 'spotify:image:ab12', width: 960 }] }] },
            },
            headerImage: { data: { sources: [{ url: 'https://i.scdn.co/image/h', maxWidth: 1000 }, { url: 'https://i.scdn.co/image/H', maxWidth: 2660 }] } },
            relatedContent: { relatedArtists: { items: [{ uri: 'spotify:artist:c', profile: { name: 'Clairo' }, visuals: { avatarImage: { sources: [{ url: 'https://i.scdn.co/image/cs', width: 160 }, { url: 'https://i.scdn.co/image/cl', width: 640 }] } } }, { uri: 'spotify:artist:d', profile: { name: 'Dodie' } }, null] } },
            discography: {
              topTracks: { items: [{ uid: 'u', track: { uri: 'spotify:track:t', name: 'Coffee', playcount: '1234567', duration: { totalMilliseconds: 90000 }, artists: { items: [{ uri: 'spotify:artist:b', profile: { name: 'beabadoobee' } }] }, albumOfTrack: { uri: 'spotify:album:a', coverArt: { sources: [{ url: 'https://i.scdn.co/image/c', width: 300 }] } } } }, { track: null }] },
              popularReleasesAlbums: { items: [{ id: 's', type: 'SINGLE' }, { id: 'a', uri: 'spotify:album:a', type: 'ALBUM' }, { id: 'b', type: 'ALBUM' }] },
              popularReleases: { items: [{ releases: { items: [{ id: 'a', type: 'ALBUM' }] } }] },
            },
          },
        },
      }),
    };
    expect(await createSpicetifyAdapter().artist('spotify:artist:b')).toEqual({
      uri: 'spotify:artist:b',
      name: 'beabadoobee',
      imageUrl: 'https://i.scdn.co/image/l',
      monthlyListeners: 42,
      bio: 'Bea <b>Kristi</b> Laus.',
      followers: 7,
      worldRank: 394,
      gallery: ['https://i.scdn.co/image/g1', 'https://i.scdn.co/image/ab12'],
      bannerUrl: 'https://i.scdn.co/image/H',
      popular: [{ uri: 'spotify:track:t', name: 'Coffee', artists: [{ name: 'beabadoobee', uri: 'spotify:artist:b' }], albumUri: 'spotify:album:a', coverUrl: 'https://i.scdn.co/image/c', durationMs: 90000, plays: 1234567 }],
      topAlbums: ['spotify:album:a', 'spotify:album:b'],
      related: [{ uri: 'spotify:artist:c', name: 'Clairo', imageUrl: 'https://i.scdn.co/image/cl' }, { uri: 'spotify:artist:d', name: 'Dodie', imageUrl: null }],
    });
    s.GraphQL = undefined;
    s.CosmosAsync = { get: async () => ({ error: { status: 403 } }) };
    expect(await createSpicetifyAdapter().artist('spotify:artist:b')).toBeNull();
  });

  it("reads a playlist's songs through PlaylistAPI, as the 2D view does", async () => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    s.Platform.PlaylistAPI = {
      getContents: async (uri: string, opts: any) => {
        expect(opts.limit).toBeGreaterThan(100);
        if (opts.offset) return { items: [] };
        return { items: [{ uri: 'spotify:track:1', name: 'Highway', artists: [{ uri: 'spotify:artist:a', name: 'A' }], album: { name: 'Roads', uri: 'spotify:album:r', images: [{ url: 'https://i.scdn.co/image/r' }] }, duration: { milliseconds: 1000 } }] };
      },
      getMetadata: async () => ({ name: 'Road Trip', images: [{ url: 'https://i.scdn.co/image/p' }], owner: { displayName: 'Me' } }),
    };
    const list = await createSpicetifyAdapter().playlist('spotify:playlist:p');
    expect(list.name).toBe('Road Trip');
    expect(list.coverUrl).toBe('https://i.scdn.co/image/p');
    expect(list.songs.map((t) => [t.name, t.album.name, t.coverUrl, t.n, t.disc])).toEqual([['Highway', 'Roads', 'https://i.scdn.co/image/r', 1, 1]]);
  });

  it('plays a playlist from a song at the place Spotify has it, local files and episodes counted, without reading it again', async () => {
    const { calls } = stubSpicetify();
    const s = (globalThis as any).Spicetify;
    s.Player.playUri = (...args: unknown[]) => void calls.push(['playUri', ...args]);
    const uris = ['spotify:track:1', 'spotify:local:a:b:mine:200', 'spotify:episode:e', 'spotify:track:2'];
    const getContents = vi.fn(async () => ({ items: uris.map((uri) => ({ uri, name: uri })), totalLength: 4 }));
    s.Platform.PlaylistAPI = { getContents };
    const spotify = createSpicetifyAdapter();
    expect((await spotify.playlist('spotify:playlist:p')).songs.map((t) => t.uri)).toEqual(['spotify:track:1', 'spotify:track:2']);
    await spotify.playAlbum('spotify:playlist:p', 'spotify:track:2');
    expect(calls).toContainEqual(['playUri', 'spotify:playlist:p', {}, { skipTo: { uri: 'spotify:track:2', index: 3 } }]);
    expect(getContents).toHaveBeenCalledTimes(1);
    // (one that's in it twice: the copy asked for; more than there are, the first)
    uris.push('spotify:track:1');
    await spotify.playlist('spotify:playlist:p');
    for (const [copy, index] of [[1, 4], [7, 0]]) {
      await spotify.playAlbum('spotify:playlist:p', 'spotify:track:1', copy);
      expect(calls).toContainEqual(['playUri', 'spotify:playlist:p', {}, { skipTo: { uri: 'spotify:track:1', index } }]);
    }
    expect(getContents).toHaveBeenCalledTimes(2);
    // (a song it didn't have as it was read: read again)
    uris.unshift('spotify:track:new');
    await spotify.playAlbum('spotify:playlist:p', 'spotify:track:new');
    expect(calls).toContainEqual(['playUri', 'spotify:playlist:p', {}, { skipTo: { uri: 'spotify:track:new', index: 0 } }]);
    expect(getContents).toHaveBeenCalledTimes(3);
  });

  it('a playlist changed elsewhere since it was read: the wrong song starting is put right, once', async () => {
    stubSpicetify();
    const S = (globalThis as any).Spicetify;
    const LIST = 'spotify:playlist:moved';
    let uris = ['a', 'b', 'c', 'd'].map((x) => `spotify:track:${x}`);
    const getContents = vi.fn(async () => ({ items: uris.map((uri) => ({ uri, name: uri })), totalLength: uris.length }));
    S.Platform.PlaylistAPI = { getContents };
    const plays: number[] = [];
    let relinked: string | null = null;
    // (Spotify goes by the place)
    S.Player.playUri = async (uri: string, _: unknown, { skipTo }: any) => {
      plays.push(skipTo.index);
      setTimeout(() => (S.Player.data = { item: { uri: relinked ?? uris[skipTo.index] }, context: { uri } }), 50);
    };
    const wait = () => new Promise((r) => setTimeout(r, 450));
    const spotify = createSpicetifyAdapter();
    await spotify.playlist(LIST);
    await spotify.playAlbum(LIST, 'spotify:track:c');
    await wait();
    expect(plays).toEqual([2]); // (nothing had moved: played once, read once)
    expect(spotify.playedReport().pressed).toMatch(/^place 2 \(remembered\) in playlist, started after \d+ ms$/);
    expect(spotify.playedReport().read).toMatch(/^4 songs in \d+ ms, whose it is \d+ ms after: (yours|shared with you|not yours)$/);
    expect(getContents).toHaveBeenCalledTimes(1);
    uris = ['spotify:track:new', ...uris];
    // (its old place holds the song that's playing already: nothing seems to start)
    await spotify.playAlbum(LIST, 'spotify:track:d');
    await new Promise((r) => setTimeout(r, 1800));
    expect(plays.slice(-2)).toEqual([3, 4]);
    expect(S.Player.data.item.uri).toBe('spotify:track:d');
    uris = uris.slice(1);
    await spotify.playlist(LIST);
    uris = ['spotify:track:new', ...uris];
    await spotify.playAlbum(LIST, 'spotify:track:b');
    await wait();
    expect(plays.slice(-2)).toEqual([1, 2]);
    expect(S.Player.data.item.uri).toBe('spotify:track:b');
    expect(spotify.playedReport().pressed).toMatch(/ANOTHER song started after \d+ ms, it had moved to 2: played from there$/);
    // (the same song by another of its addresses isn't another song)
    relinked = 'spotify:track:c-too';
    const n = plays.length;
    await spotify.playAlbum(LIST, 'spotify:track:c');
    await wait();
    expect(plays.length).toBe(n + 1);
  });

  it.each([true, false])('reads a very long playlist whole, in order (it says how many: %s)', async (says) => {
    stubSpicetify();
    const s = (globalThis as any).Spicetify;
    const all = Array.from({ length: 3210 }, (_, i) => ({ uri: `spotify:track:${i}`, name: `${i}` }));
    let now = 0;
    let most = 0;
    s.Platform.PlaylistAPI = {
      getContents: async (_: string, { offset, limit }: any) => {
        most = Math.max(most, ++now);
        await new Promise((r) => setTimeout(r, offset === 500 ? 5 : 1));
        now--;
        return { items: all.slice(offset, offset + limit), ...(says ? { totalLength: all.length } : {}) };
      },
    };
    const { songs } = await createSpicetifyAdapter().playlist('spotify:playlist:long');
    expect(songs.map((t) => t.uri)).toEqual(all.map((t) => t.uri));
    expect(most).toBe(says ? 6 : 1);
  });

  it("reads the library's folders and playlists as a tree, pins from the library itself, podcasts left out (#20)", async () => {
    stubSpicetify();
    const S = (globalThis as any).Spicetify;
    S.Platform.RootlistAPI = {
      getContents: async () => ({
        items: [
          { type: 'folder', uri: 'spotify:user:me:folder:f', name: '📁 03. Div 📦', items: [{ type: 'playlist', uri: 'spotify:playlist:a', name: 'A', images: [{ url: 'spotify:image:ab12', width: 60 }, { url: 'spotify:image:cd34', width: 640 }], owner: { displayName: 'Me' } }] },
          { type: 'playlist', uri: 'spotify:playlist:b', name: 'B', images: [], owner: { name: 'Someone' } },
          { type: 'show', uri: 'spotify:show:s', name: 'A podcast' },
        ],
      }),
    };
    S.Platform.LibraryAPI = { getContents: async () => ({ items: [{ uri: 'spotify:playlist:b', pinned: true }, { uri: 'spotify:playlist:a', pinned: false }] }) };
    expect(await createSpicetifyAdapter().libraryTree()).toEqual([
      { kind: 'folder', uri: 'spotify:user:me:folder:f', name: '📁 03. Div 📦', pinned: false, items: [{ kind: 'playlist', uri: 'spotify:playlist:a', name: 'A', pinned: false, imageUrl: 'https://i.scdn.co/image/cd34', owner: 'Me' }] },
      { kind: 'playlist', uri: 'spotify:playlist:b', name: 'B', pinned: true, imageUrl: null, owner: 'Someone' },
    ]);
  });

  it("asks Spotify's lyrics source with the session's token, once per song; a 404 is no words", async () => {
    stubSpicetify();
    const S = (globalThis as any).Spicetify;
    S.Platform.AuthorizationAPI = { getState: () => ({ token: { accessToken: 'tok' } }) };
    const asked: [string, any][] = [];
    const answers: Record<string, () => Response> = {
      a: () => new Response(JSON.stringify({ lyrics: { syncType: 'LINE_SYNCED', providerDisplayName: 'Musixmatch', lines: [{ startTimeMs: '1500', words: 'la la' }, { startTimeMs: '4000', words: '♪' }] } })),
      b: () => new Response('', { status: 404 }),
      c: () => new Response('', { status: 500 }),
    };
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: any) => {
      asked.push([url, init]);
      return answers[/track\/(\w)\//.exec(url)![1]!]!();
    }) as typeof fetch;
    try {
      const spotify = createSpicetifyAdapter();
      const song = (id: string) => ({ uri: `spotify:track:${id}`, name: id, artists: [], album: { name: '', uri: '' }, durationMs: 1, coverUrl: 'https://i.scdn.co/image/x' });
      expect(await spotify.lyrics(song('a'))).toEqual({ synced: true, provider: 'Musixmatch', lines: [{ ms: 1500, text: 'la la' }, { ms: 4000, text: '' }] });
      await spotify.lyrics(song('a'));
      expect(asked).toHaveLength(1);
      expect(asked[0]![0]).toContain('https://spclient.wg.spotify.com/color-lyrics/v2/track/a/image/https%3A%2F%2Fi.scdn.co%2Fimage%2Fx?');
      expect(asked[0]![1].headers.Authorization).toBe('Bearer tok');
      expect(await spotify.lyrics(song('b'))).toBeNull();
      await expect(spotify.lyrics(song('c'))).rejects.toThrow('500');
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it("reads words that aren't synced as they come, and an answer without lines as none", () => {
    expect(readLyrics({ lyrics: { syncType: 'UNSYNCED', lines: [{ startTimeMs: '0', words: 'one' }] } })).toEqual({ synced: false, provider: '', lines: [{ ms: 0, text: 'one' }] });
    expect(readLyrics({ lyrics: { lines: [] } })).toBeNull();
    expect(readLyrics(null)).toBeNull();
  });

  it("catches Spotify's own full-screen buttons before Spotify does, and lets go of them again", () => {
    stubSpicetify();
    document.body.innerHTML =
      '<div class="Root__now-playing-bar"><button data-testid="fullscreen-mode-button"><svg></svg></button></div><div class="main-nowPlayingView-headerButtonWrapper"><button>…</button><button id="expand">Expand</button></div><button id="other">Other</button>';
    let spotifyOwn = 0;
    document.body.addEventListener('click', () => spotifyOwn++);
    let opened = 0;
    const off = createSpicetifyAdapter().onFullScreenButton(() => opened++);
    document.querySelector('[data-testid="fullscreen-mode-button"] svg')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.getElementById('expand')!.click();
    document.getElementById('other')!.click();
    expect([opened, spotifyOwn]).toEqual([2, 1]);
    off();
    document.getElementById('expand')!.click();
    expect([opened, spotifyOwn]).toEqual([2, 2]);
  });
});

describe('playlists and discographies', () => {
  it("says which playlist changed: by a call here, or by Spotify's own word, several at once said once", async () => {
    stubSpicetify();
    const events = new Map<string, (e: unknown) => void>();
    const add = vi.fn(async (_uri: string) => {});
    const api = { add, getEvents: () => ({ addListener: (n: string, f: (e: unknown) => void) => events.set(n, f), removeListener: (n: string) => events.delete(n) }) };
    (globalThis as any).Spicetify.Platform.PlaylistAPI = api;
    const cb = vi.fn();
    const stop = createSpicetifyAdapter().onPlaylistChange(cb);
    await api.add('spotify:playlist:p');
    events.get('operation_complete')!({ data: { uri: 'spotify:playlist:p' } });
    events.get('update')!({ data: { uri: 'spotify:playlist:q' } });
    await vi.waitFor(() => expect(cb.mock.calls.flat().sort()).toEqual(['spotify:playlist:p', 'spotify:playlist:q']));
    stop();
    expect(api.add).toBe(add);
    expect(events.size).toBe(0);
  });

  it("reads an artist's whole discography, all its pages, newest first", async () => {
    stubSpicetify();
    const item = (n: number) => ({ releases: { items: [{ id: `a${n}`, name: `R${n}`, type: n ? 'SINGLE' : 'ALBUM', date: { isoString: '2021-05-07T00:00:00Z' }, tracks: { totalCount: 3 }, coverArt: { sources: [{ url: 'small', width: 64 }, { url: 'big', width: 640 }] } }] } });
    const Request = vi.fn(async (_d: unknown, v: { offset?: number }) => ({ data: { artistUnion: v.offset === undefined ? { profile: { name: 'Band' } } : { discography: { all: { totalCount: 51, items: v.offset ? [item(50)] : Array.from({ length: 50 }, (_, i) => item(i)) } } } } }));
    (globalThis as any).Spicetify.GraphQL = { Definitions: { queryArtistOverview: {} }, Request };
    const d = await createSpicetifyAdapter().discography('spotify:artist:b');
    expect(d.name).toBe('Band');
    expect(d.releases.length).toBe(51);
    expect(d.releases[0]).toEqual({ uri: 'spotify:album:a0', name: 'R0', coverUrl: 'big', kind: 'album', date: '2021-05-07', songs: 3 });
  });

  it("a cover's drag is never empty: with Spicetify's drag helper missing or broken, it's filled all the same", () => {
    for (const helper of [undefined, { DragHandler: () => { throw new Error('changed'); } }]) {
      stubSpicetify();
      Object.assign((globalThis as any).Spicetify, { ReactHook: helper, React: { createElement: (f: () => null) => f }, ReactDOM: { render: (f: () => null) => f() } });
      for (const [uri, link, song] of [
        ['spotify:playlist:p1', 'https://open.spotify.com/playlist/p1', ''],
        ['spotify:track:t1', 'https://open.spotify.com/track/t1', 'spotify:track:t1'],
      ] as const) {
        const held: Record<string, string> = {};
        const e = { dataTransfer: { getData: (t: string) => held[t] ?? '', setData: (t: string, v: string) => void (held[t] = v) } } as unknown as DragEvent;
        createSpicetifyAdapter().dragLibraryItem(e, uri, 'It');
        expect([held['text/uri-list'], held['text/plain'], held['text/x-spotify-tracks'] ?? '']).toEqual([link, link, song]);
      }
      // (several songs picked: each on a line of its own)
      const held: Record<string, string> = {};
      const e = { dataTransfer: { getData: (t: string) => held[t] ?? '', setData: (t: string, v: string) => void (held[t] = v) } } as unknown as DragEvent;
      createSpicetifyAdapter().dragLibraryItem(e, ['spotify:track:a', 'spotify:track:b'], '2 songs');
      expect(held['text/x-spotify-tracks']).toBe('spotify:track:a\nspotify:track:b');
      expect(held['text/uri-list']).toBe('https://open.spotify.com/track/a\nhttps://open.spotify.com/track/b');
    }
  });

  it('a new playlist is found in the library, among others of the same name, when Spotify says nothing of it', async () => {
    stubSpicetify();
    const items: any[] = [{ type: 'folder', uri: 'f', items: [{ type: 'playlist', uri: 'spotify:playlist:old', name: 'Mix' }] }];
    const S = (globalThis as any).Spicetify;
    S.Platform.RootlistAPI = {
      getContents: async () => ({ items: [...items] }),
      createPlaylist: vi.fn(async (name: string) => void setTimeout(() => items.unshift({ type: 'playlist', uri: 'spotify:playlist:new', name }), 300)),
    };
    expect(await createSpicetifyAdapter().makePlaylist('Mix')).toEqual({ uri: 'spotify:playlist:new', name: 'Mix' });
    expect(S.Platform.RootlistAPI.createPlaylist).toHaveBeenCalledWith('Mix', { before: 'start' });
    S.Platform.RootlistAPI.createPlaylist = async () => 'spotify:playlist:told';
    expect((await createSpicetifyAdapter().makePlaylist('B')).uri).toBe('spotify:playlist:told');
  });
});

describe('shuffle, repeat and a song\'s tempo', () => {
  afterEach(() => delete (globalThis as Record<string, unknown>).Spicetify);

  it('says what Spotify does not allow for what is playing, and nothing when it allows all', () => {
    stubSpicetify();
    const S = (globalThis as any).Spicetify;
    const spotify = createSpicetifyAdapter();
    expect(spotify.nowPlaying().cant).toBeUndefined();
    S.Player.data.restrictions = { canToggleShuffle: false, canToggleRepeatContext: false, canToggleRepeatTrack: true };
    expect(spotify.nowPlaying().cant).toEqual({ shuffle: true, repeatAll: true });
  });

  it('repeat waits until Spotify has it so, and rejects when it stays as it was', async () => {
    stubSpicetify();
    const S = (globalThis as any).Spicetify;
    let at = 0;
    S.Player.getRepeat = () => at;
    S.Player.setRepeat = (to: number) => void setTimeout(() => (at = to), 60);
    const spotify = createSpicetifyAdapter();
    await spotify.setRepeat('context');
    expect(spotify.nowPlaying().repeat).toBe('context');
    S.Player.setRepeat = () => {};
    await expect(spotify.setRepeat('track')).rejects.toThrow('repeat stayed');
  });

  it('reads the tempo; null for a song it is not known for, and for what is no song', async () => {
    stubSpicetify();
    (globalThis as any).Spicetify.Platform.AuthorizationAPI = { getState: () => ({ token: { accessToken: 't' } }) };
    const real = globalThis.fetch;
    const asked: string[] = [];
    globalThis.fetch = (async (url: string) => {
      asked.push(url);
      return url.endsWith('known') ? { ok: true, status: 200, json: async () => ({ audio_features: [{ tempo: 128.02 }] }) } : { ok: false, status: 404 };
    }) as any;
    try {
      const spotify = createSpicetifyAdapter();
      expect(await spotify.tempo('spotify:track:known')).toBe(128.02);
      expect(await spotify.tempo('spotify:track:other')).toBeNull();
      expect(await spotify.tempo('spotify:episode:e')).toBeNull();
      expect(asked).toHaveLength(2);
    } finally {
      globalThis.fetch = real;
    }
  });
});

it('a video switched to from its song keeps the song’s record and cover; the next song has its own', () => {
  stubSpicetify();
  const spotify = createSpicetifyAdapter();
  const data = (globalThis as unknown as { Spicetify: { Player: { data: unknown } } }).Spicetify.Player.data as { item: Record<string, unknown> };
  const song = spotify.nowPlaying().track!;
  data.item = { ...data.item, uri: 'spotify:track:v', album: { name: 'Song', uri: 'spotify:album:single' }, metadata: { image_xlarge_url: 'spotify:image:ab6742d3000053b7' } };
  for (let i = 0; i < 2; i++) expect(spotify.nowPlaying().track).toMatchObject({ uri: 'spotify:track:v', songUri: song.uri, isVideo: true, album: { uri: 'spotify:album:r' }, coverUrl: song.coverUrl });
  data.item = { ...data.item, uri: 'spotify:track:2', name: 'Next', metadata: { image_xlarge_url: 'spotify:image:ab67616d0000b274' } };
  expect(spotify.nowPlaying().track).toMatchObject({ uri: 'spotify:track:2', album: { uri: 'spotify:album:single' } });
  expect(spotify.nowPlaying().track!.songUri).toBeUndefined();
});

it('from one video to the next: on the record of its song, as the queue had it', () => {
  stubSpicetify();
  const S = (globalThis as unknown as { Spicetify: { Player: { data: { item: Record<string, unknown> } }; Queue?: unknown } }).Spicetify;
  const item = S.Player.data.item;
  const entry = (uri: string, title: string, image: string) => ({ contextTrack: { uri, uid: uri, metadata: { title, artist_name: 'Band', artist_uri: 'spotify:artist:b', album_uri: 'spotify:album:r', album_title: 'Record', image_xlarge_url: image } }, provider: 'context' });
  S.Queue = { prevTracks: [], nextTracks: [entry('spotify:track:2', 'Second', 'spotify:image:ab67616d0000b273')] };
  const spotify = createSpicetifyAdapter();
  spotify.nowPlaying();
  S.Queue = { prevTracks: [], nextTracks: [entry('spotify:track:3', 'Third', 'spotify:image:ab67616d0000b273')] };
  S.Player.data.item = { ...item, uri: 'spotify:track:v2', name: 'Second (Official Video)', album: { name: 'Second', uri: 'spotify:album:single' }, metadata: { image_xlarge_url: 'spotify:image:ab6742d3000053b7' } };
  for (let i = 0; i < 2; i++) expect(spotify.nowPlaying().track).toMatchObject({ uri: 'spotify:track:v2', songUri: 'spotify:track:2', name: 'Second', album: { uri: 'spotify:album:r' }, coverUrl: expect.stringContaining('ab67616d') });
});
