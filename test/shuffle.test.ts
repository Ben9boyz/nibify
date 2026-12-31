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

/** a Spotify that plays a record its own way (`next`: what it says is to come), and a list given to it as given */
function record(next: (songs: string[]) => string[], { starts = true, stuck = false } = {}) {
  let on = true;
  let given: string[] = [];
  const songs = Array.from({ length: 10 }, (_, i) => `spotify:track:s${i}`);
  const heard = new Set<() => void>();
  const up = (uris: string[]) => ({ nextTracks: uris.map((u, i) => ({ provider: 'context', contextTrack: { uri: u, uid: `u${i}`, metadata: { title: u } } })) });
  const S: any = {
    Player: {
      data: { context: { uri: 'spotify:album:x' }, item: { uri: songs[0] } },
      getShuffle: () => on,
      isPlaying: () => true,
      getRepeat: () => 0,
      addEventListener: (_: string, cb: () => void) => heard.add(cb),
      origin: { setShuffle: async (v: boolean) => ((on = v), v || (S.Queue = up(given.slice(1)))) },
      playUri: vi.fn(async (uri: string, _c: unknown, o: any) => {
        if (starts) S.Player.data = { context: { uri }, item: { uri: o.skipTo.uri } };
        S.Queue = up(next(songs));
        heard.forEach((cb) => cb());
      }),
    },
    Platform: {
      username: 'me',
      History: { location: { pathname: '/' }, listen: () => () => {} },
      PlayerAPI: {
        play: vi.fn(async (c: any) => {
          given = c.pages[0].items.map((x: any) => x.uri);
          S.Player.data = { context: { uri: c.uri }, item: { uri: given[0] } };
          S.Queue = up(stuck && on ? [given[1]!, given[0]!, given[1]!] : given.slice(1));
        }),
      },
    },
    Queue: { nextTracks: [] },
    GraphQL: { Definitions: { getAlbum: {} }, Request: async () => ({ data: { albumUnion: { name: 'X', tracksV2: { totalCount: 10, items: songs.map((uri, i) => ({ track: { uri, name: uri, trackNumber: i + 1, discNumber: 1 } })) } } } }) },
  };
  const play = S.Platform.PlayerAPI.play;
  (globalThis as any).Spicetify = S;
  sessionStorage.clear();
  return { S, songs, play, a: createSpicetifyAdapter() };
}

it.each([
  ['the same two songs over and over', (s: string[]) => [s[3]!, s[1]!, s[3]!, s[1]!, s[3]!, s[1]!], true, /only 2 songs to come/],
  ["the record's own order", (s: string[]) => s.slice(1, 7), true, /IN ORDER/],
  ['the song that was on, still', (s: string[]) => [s[4]!, s[1]!, s[8]!, s[2]!, s[6]!], false, /did NOT change/],
])('Shuffle that gives %s: nibify mixes the whole record itself, and it is still that record', async (_, next, starts, why) => {
  const { S, songs, play, a } = record(next, { starts });
  // (the question before a record starts isn't asked again for it)
  const free = a.guardPlays((p) => !!p.songUri);
  await a.playShuffled('spotify:album:x');
  await vi.waitFor(() => (expect(a.playedReport().pressed).toMatch(why), expect(play).toHaveBeenCalledOnce()), 6000);
  const given = play.mock.calls[0]![0].pages[0].items.map((x: any) => x.uri);
  expect([...given].sort()).toEqual([...songs].sort());
  expect(given[0]).toBe(S.Player.playUri.mock.calls[0][2].skipTo.uri);
  expect(given[0]).not.toBe(songs[0]);
  expect(a.nowPlaying().contextUri).toBe('spotify:album:x');
  // (and so do the play history and Listen later)
  const core = readFileSync('vendor/spicetify-compact/spicetify/Extensions/accueil-core.js', 'utf8');
  const recordFor = new Function(`${core.slice(core.indexOf('const nibRecordFor'), core.indexOf('// Marque « écouté »'))}; return nibRecordFor;`)();
  expect(recordFor(S.Player.data.context.uri)).toBe('spotify:album:x');
  expect(recordFor('spotify:user:me:folder:0')).toBe('spotify:user:me:folder:0');
  await vi.waitFor(() => expect(a.playedReport().pressed).toMatch(why));
  free();
  delete (globalThis as any).Spicetify;
}, 10_000);

it("when Spotify's shuffle goes round a few songs of nibify's own list too, it is turned off: the list is mixed already", async () => {
  const { S, play, a } = record((s) => [s[3]!, s[1]!, s[3]!], { stuck: true });
  await a.playShuffled('spotify:album:x');
  await vi.waitFor(() => expect(S.Player.getShuffle()).toBe(false), 8000);
  expect(play).toHaveBeenCalledOnce();
  expect(new Set(a.queue().nextFrom.map((q) => q.track.uri)).size).toBe(9);
  await vi.waitFor(() => expect(a.playedReport().pressed).toMatch(/shuffle turned off/));
  delete (globalThis as any).Spicetify;
}, 10_000);

it("Shuffle that Spotify does well is left to it, and the Report says what played", async () => {
  const { play, a } = record((s) => [4, 1, 8, 2, 6, 9].map((i) => s[i]!));
  await a.playShuffled('spotify:album:x');
  await vi.waitFor(() => expect(a.playedReport().pressed).toMatch(/songs mixed; places played after Shuffle: \d+ of 10, repeat off/), 4000);
  // (and what was lined up as each began)
  await vi.waitFor(() => expect(a.playedReport().pressed).toMatch(/at each: \d+ then 5 2 9 3 7 of 6/), 2000);
  expect(play).not.toHaveBeenCalled();
  delete (globalThis as any).Spicetify;
});

it('shuffled only if Spotify has it so: found off once it plays, it begins at its first song, and Shuffle is left alone', async () => {
  const { S, a, songs } = record((s) => s.slice(1));
  await a.setShuffle(false);
  S.Player.data = { context: { uri: 'spotify:album:other' }, item: { uri: 'spotify:track:o' } };
  const set = vi.spyOn(S.Player.origin, 'setShuffle');
  await a.playShuffled('spotify:album:x', { asSpotify: true });
  expect(set).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(S.Player.playUri).toHaveBeenCalledTimes(2), 3000);
  expect(S.Player.playUri.mock.calls[1][2].skipTo.uri).toBe(songs[0]);
  expect(set).not.toHaveBeenCalled();
  expect(a.playedReport().pressed).toContain('Spotify has it off for this one');
  delete (globalThis as any).Spicetify;
}, 6000);

/** Spotify's own Shuffle in its bar, going round: off, on, and smart where there is any */
function bar(S: any, has: boolean) {
  document.body.innerHTML = '<div class="Root__now-playing-bar"><div class="player-controls__left"><button aria-label="Tilfeldig"></button><button data-testid="control-button-skip-back"></button></div></div>';
  const button = document.querySelector('button')!;
  S.Player.data.smartShuffle = false;
  button.addEventListener('click', () => {
    if (S.Player.data.smartShuffle) return void ((S.Player.data.smartShuffle = false), S.Player.origin.setShuffle(false));
    if (S.Player.getShuffle()) return void (has ? (S.Player.data.smartShuffle = true) : S.Player.origin.setShuffle(false));
    S.Player.origin.setShuffle(true);
  });
}
it('Smart Shuffle that Spotify shows only by another drawing on its button: known by that, once the plain one was seen', async () => {
  const { S, a } = record((s) => s);
  bar(S, true);
  const button = document.querySelector('button')!;
  const draw = (d: string) => (button.innerHTML = `<svg><path d="${d}"/></svg>`);
  S.Player.data.context = { uri: 'spotify:playlist:p' };
  await a.setShuffle(false);
  draw('M1 1');
  expect(a.nowPlaying().smart).toBeUndefined();
  await a.setShuffle(true);
  expect(a.nowPlaying().smart).toBeUndefined();
  draw('M2 2');
  expect(a.nowPlaying()).toMatchObject({ shuffle: true, smart: true });
  button.setAttribute('aria-checked', 'true');
  expect(a.nowPlaying().smart).toBeUndefined();
  button.setAttribute('aria-checked', 'mixed');
  expect(a.nowPlaying().smart).toBe(true);
  document.body.innerHTML = '';
  delete (globalThis as any).Spicetify;
});
it('Smart Shuffle: on by Spotify’s own button, off by it too; a record that has none is just shuffled', async () => {
  const { S, a } = record((s) => s);
  bar(S, true);
  await a.setShuffle(false);
  expect(await a.smartShuffle()).toBe(true);
  expect(a.nowPlaying()).toMatchObject({ shuffle: true, smart: true });
  await a.setShuffle(false);
  expect(a.nowPlaying().shuffle).toBe(false);
  expect(a.nowPlaying().smart).toBeUndefined();
  await a.cycleShuffle();
  await a.cycleShuffle();
  expect(a.nowPlaying().smart).toBe(true);
  bar(S, false);
  await a.setShuffle(true);
  expect(await a.smartShuffle()).toBe(false);
  expect(a.nowPlaying().shuffle).toBe(true);
  document.body.innerHTML = '';
  delete (globalThis as any).Spicetify;
});
