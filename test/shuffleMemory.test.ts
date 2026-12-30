// Play as Spotify has the record: shuffled or not is Spotify's to say, for each (src/lib/playRecord.ts, shuffleMemory.svelte.ts).
import { goOn } from '../src/lib/leftOff';
import { pressShuffle } from '../src/lib/modes';
import { playRecord, playSong } from '../src/lib/playRecord';
import { nextWay, startShuffleMemory, wayOf } from '../src/lib/shuffleMemory.svelte';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

const SUN = 'spotify:album:sun';
const MOON = 'spotify:album:moon';
const MIX = 'spotify:playlist:mix';
const songs = (uri: string) => ['One', 'Two', 'Three'].map((name, i) => ({ ...fakeTrack(`${name} ${uri.split(':')[2]}`, uri, 200_000), n: i + 1, disc: 1 }));

let spotify: FakeSpotify;
let stop = () => {};
/** as Spotify has each: put so a moment after it began, and changed when Shuffle is while it plays */
let theirs: Record<string, boolean>;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const now = () => spotify.nowPlaying();
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  theirs = {};
  spotify = createFakeSpotify({ albums: [SUN, MOON].map((uri) => ({ uri, name: uri, artists: [], coverUrl: null, songs: songs(uri) })), playlists: [{ uri: MIX, name: 'Mix', songs: songs(SUN) }] });
  const set = spotify.setShuffle.bind(spotify);
  spotify.setShuffle = async (on) => {
    const uri = now().contextUri;
    if (uri) theirs[uri] = on;
    await set(on);
  };
  const play = spotify.playAlbum.bind(spotify);
  spotify.playAlbum = async (uri, ...rest) => {
    await play(uri, ...rest);
    setTimeout(() => now().contextUri === uri && void set(theirs[uri] ?? false), 300);
  };
  stop = startShuffleMemory(spotify);
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

it('an album Spotify has shuffled is shuffled, never seen here or not; the next one is in order, and neither is changed by it', async () => {
  theirs = { [SUN]: true };
  const mixed = vi.spyOn(spotify, 'playShuffled');
  await playRecord(spotify, SUN);
  await wait(1000);
  expect(mixed).toHaveBeenCalledWith(SUN, { asSpotify: true });
  await wait(3000);
  expect(wayOf(SUN)).toBe('on');
  mixed.mockClear();
  await playRecord(spotify, MOON);
  await wait(4000);
  expect(mixed).not.toHaveBeenCalled();
  expect(now()).toMatchObject({ shuffle: false, contextUri: MOON, track: { name: 'One moon' } });
  expect(theirs).toEqual({ [SUN]: true });
  // (known now: from any song at once, and after a restart too)
  stop();
  stop = startShuffleMemory(spotify);
  await playRecord(spotify, SUN);
  expect(mixed).toHaveBeenCalledWith(SUN, { asSpotify: true });
});

it('a playlist never seen is guessed to be as most of yours are', () => {
  expect(wayOf(MIX)).toBe('on');
  stop();
  localStorage.setItem('nibify:shuffle-of', '0pa 0pb 1pc 1ax 1ay');
  stop = startShuffleMemory(spotify);
  expect(wayOf(MIX)).toBe('off');
  expect(wayOf('spotify:playlist:c')).toBe('on');
  expect(wayOf(MOON)).toBe('off');
});

it('pressed for one that isn’t playing: set once it plays, and what plays keeps its own', async () => {
  theirs = { [SUN]: false };
  await playRecord(spotify, SUN);
  await wait(4000);
  nextWay(MOON);
  expect(wayOf(MOON)).toBe('on');
  await playSong(spotify, MOON, songs(MOON)[1]!.uri);
  await wait(3000);
  expect(theirs).toEqual({ [SUN]: false, [MOON]: true });
  expect(now()).toMatchObject({ shuffle: true, track: { name: 'Two moon' } });
});

it('Continue goes on in order, whatever Spotify has it as; a playlist goes round by Smart Shuffle', async () => {
  theirs = { [MOON]: true };
  void goOn(spotify, MOON, { song: songs(MOON)[2]!.uri, ms: 90_000, at: 0 });
  await wait(2500);
  expect(now()).toMatchObject({ shuffle: false, track: { name: 'Three moon' } });
  theirs[MIX] = false;
  await playRecord(spotify, MIX);
  await wait(4000);
  const press = async () => (await pressShuffle(spotify, () => {}), wayOf(MIX));
  const from = wayOf(MIX);
  const round = [from, await press(), await press(), await press()];
  expect(round[3]).toBe(from);
  expect([...new Set(round)].sort()).toEqual(['off', 'on', 'smart']);
});
