// Shuffle: a mood's ▶ in the 2D view (vendor accueil), and Spotify's own shuffle on before what it's for plays.
import { readFileSync } from 'node:fs';
import { createSpicetifyAdapter, inItsOrder } from '../src/spotify/spicetify';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const cut = (a: string, b: string) => code.slice(code.indexOf(a), code.indexOf(b, code.indexOf(a)));

/** a Spotify that plays its own songs for an address it knows, whatever is handed to it, and turns shuffle on in its own time */
function spotify({ takesLists = true, locked = false } = {}) {
  const lists: Record<string, string[]> = Object.fromEntries(['a', 'b', 'c'].map((l) => [`spotify:playlist:${l}`, Array.from({ length: 30 }, (_, i) => `spotify:track:${l}${i}`)]));
  const s = { shuffle: false, startedShuffled: null as boolean | null, playing: [] as string[], queue: [] as string[] };
  const Player: any = {
    data: { context: { uri: 'spotify:album:before' }, item: { uri: 'spotify:track:before' } },
    getShuffle: () => s.shuffle,
    origin: { setShuffle: (on: boolean) => new Promise<void>((r) => setTimeout(() => ((s.shuffle = on), r()), 60)) },
    setShuffle: (on: boolean) => void Player.origin.setShuffle(on),
    playUri: async (uri: string) => PlayerAPI.play({ uri }),
  };
  const PlayerAPI = {
    async play(c: { uri: string; pages?: { items: { uri: string }[] }[] }) {
      if (locked) return;
      const own = lists[c.uri] ?? (c.uri.startsWith('spotify:track:') ? [c.uri] : null);
      const songs = own ?? (takesLists ? c.pages?.[0]?.items.map((i) => i.uri) : null);
      if (!songs) return;
      s.startedShuffled = s.shuffle;
      s.playing = songs;
      Player.data = { context: { uri: c.uri }, item: { uri: songs[0] } };
    },
    addToQueue: async (q: { uri: string }[]) => void s.queue.push(...q.map((x) => x.uri)),
  };
  const Spicetify = { Player, Platform: { username: 'me', PlayerAPI } };
  const { playMood } = new Function('Spicetify', 'window', 'lists', `
    const tr = (x) => x, warn = () => {};
    const moodTracks = async (uri) => lists[uri];
    ${cut('async function pool', 'async function trackArtists')}
    ${cut('async function nibShuffle', '// ---------- plus tard')}
    return { playMood };`.replace(/function openUri[\s\S]*?(?=\/\/ Lance tout un dossier)/, ''))(Spicetify, {}, lists) as any;
  return { s, Spicetify, mood: () => playMood('Chill', Object.keys(lists).map((uri) => ({ uri }))) };
}

it("a mood's ▶ plays songs of every playlist in it, shuffled by Spotify", async () => {
  const { s, mood } = spotify();
  await mood();
  expect(new Set(s.playing.map((u) => u.slice(14, 15)))).toEqual(new Set(['a', 'b', 'c']));
  expect(s.playing).toHaveLength(90);
  expect(s.startedShuffled).toBe(true);
  expect(s.queue).toEqual([]);
});

it("doesn't Spotify take the list, the songs are queued; does a lock refuse it, nothing is", async () => {
  const no = spotify({ takesLists: false });
  await no.mood();
  expect(new Set([...no.s.playing, ...no.s.queue].map((u) => u.slice(14, 15))).size).toBe(3);
  expect(no.s.queue).toHaveLength(79);
  const held = spotify({ locked: true });
  await held.mood();
  expect(held.s.queue).toEqual([]);
}, 15_000);

it('the adapter says shuffle is on only once it is', async () => {
  const { s, Spicetify } = spotify();
  (globalThis as any).Spicetify = Object.assign(Spicetify, { Platform: { ...Spicetify.Platform, History: { location: { pathname: '/' }, listen: () => () => {} } } });
  const a = createSpicetifyAdapter();
  await a.setShuffle(true);
  expect(s.shuffle).toBe(true);
  await a.playAlbum('spotify:playlist:a');
  expect(s.startedShuffled).toBe(true);
  delete (globalThis as any).Spicetify;
});

it('songs to come that follow the record are seen; mixed ones, or too few to tell, are not', () => {
  const order = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  expect(inItsOrder(['c', 'd', 'e', 'f', 'g'], order)).toBe(true);
  expect(inItsOrder(['c', 'd', 'e', 'f'], order)).toBe(true);
  expect(inItsOrder(['c', 'd', 'a', 'f', 'g'], order)).toBe(false);
  expect(inItsOrder(['g', 'h'], order)).toBe(false);
});

it("Shuffle on a record starts at one of its songs, and is turned on again when Spotify drops it or keeps the order", async () => {
  const songs = Array.from({ length: 10 }, (_, i) => `spotify:track:s${i}`);
  const turns: boolean[] = [];
  let on = false;
  const S: any = {
    Player: {
      data: { context: { uri: 'spotify:album:before' }, item: { uri: 'spotify:track:before' } },
      getShuffle: () => on,
      isPlaying: () => true,
      origin: { setShuffle: async (v: boolean) => void (turns.push(v), (on = v)) },
      playUri: vi.fn(async (uri: string, _c: unknown, o: any) => {
        // (another record: its shuffle is gone, and what's to come is in the record's order)
        on = false;
        S.Player.data = { context: { uri }, item: { uri: o.skipTo.uri } };
        S.Queue = { nextTracks: songs.slice(1, 7).map((u, i) => ({ provider: 'context', contextTrack: { uri: u, uid: `u${i}`, metadata: { title: u } } })) };
      }),
    },
    Platform: { History: { location: { pathname: '/' }, listen: () => () => {} } },
    Queue: { nextTracks: [] },
    GraphQL: { Definitions: { getAlbum: {} }, Request: async () => ({ data: { albumUnion: { name: 'X', tracksV2: { totalCount: 10, items: songs.map((uri, i) => ({ track: { uri, name: uri, trackNumber: i + 1, discNumber: 1 } })) } } } }) },
  };
  (globalThis as any).Spicetify = S;
  const a = createSpicetifyAdapter();
  await a.playShuffled('spotify:album:x');
  expect(songs).toContain(S.Player.playUri.mock.calls[0][2].skipTo.uri);
  await vi.waitFor(() => expect(turns).toEqual([true, true, false, true]), 4000);
  expect(on).toBe(true);
  expect(a.playedReport().pressed).toMatch(/TURNED OFF by Spotify, on again, songs IN ORDER, shuffled again/);
  delete (globalThis as any).Spicetify;
});
