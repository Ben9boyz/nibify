// The real adapter against a stand-in `Spicetify` global, shaped like Spotify's.
import { createSpicetifyAdapter, readQueue, spicetifyReady } from '../src/spotify/spicetify';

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
    spotify.setRepeat('context');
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
    expect(calls).toContainEqual(['playUri', 'spotify:album:dbl', {}, { skipTo: { uri: 'spotify:track:2' } }]);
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
              artists: { items: [{ uri: 'spotify:artist:b', profile: { name: 'beabadoobee' } }] },
              coverArt: { sources: [{ url: 'https://i.scdn.co/image/small', width: 64 }, { url: 'https://i.scdn.co/image/big', width: 640 }] },
              discs: { items: [{ number: 1, tracks: { totalCount: 2 } }, { number: 2, tracks: { totalCount: 1 } }] },
              tracksV2: { totalCount: 3, items: [track('spotify:track:1', 'One', 1), track('spotify:track:2', 'Two', 2), track('spotify:track:3', 'Three', 1)] },
            },
          },
        };
      },
    };
    s.CosmosAsync = { get: async () => ({}) };
    const album = await createSpicetifyAdapter().album('spotify:album:lw');
    expect(asked[0]).toEqual([{ name: 'getAlbum' }, 'spotify:album:lw', 0]);
    expect(album.name).toBe('Loveworm');
    expect(album.coverUrl).toBe('https://i.scdn.co/image/big');
    expect(album.artists[0]!.name).toBe('beabadoobee');
    expect(album.songs.map((t) => [t.name, t.disc, t.n, t.durationMs])).toEqual([['One', 1, 1, 1000], ['Two', 1, 2, 2000], ['Three', 2, 1, 1000]]);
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
            stats: { monthlyListeners: 42 },
            visuals: { avatarImage: { sources: [{ url: 'https://i.scdn.co/image/s', width: 160 }, { url: 'https://i.scdn.co/image/l', width: 640 }] } },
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
});
