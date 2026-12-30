// ▶ in the grid: a playlist shuffled, an album as Shuffle stands (src/lib/playRecord.ts, src/lib/lentShuffle.ts).
import { startLentShuffle } from '../src/lib/lentShuffle';
import { pressShuffle } from '../src/lib/modes';
import { playRecord } from '../src/lib/playRecord';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

const SUN = 'spotify:album:sun';
const MIX = 'spotify:playlist:mix';
const sun = ['One', 'Two', 'Three'].map((name, i) => ({ ...fakeTrack(name, SUN, 200_000), n: i + 1, disc: 1 }));

let spotify: FakeSpotify;
let stop = () => {};
const press = (uri: string) => playRecord(spotify, uri, undefined, { mixed: true });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const on = () => spotify.nowPlaying().shuffle;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  spotify = createFakeSpotify({ albums: [{ uri: SUN, name: 'Sun', artists: [], coverUrl: null, songs: sun }], playlists: [{ uri: MIX, name: 'Mix', songs: sun }] });
  stop = startLentShuffle(spotify);
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

it('a playlist is shuffled; the album after it is in order, Shuffle as it was', async () => {
  const mixed = vi.spyOn(spotify, 'playShuffled');
  await press(MIX);
  expect(mixed).toHaveBeenCalledWith(MIX);
  expect(on()).toBe(true);
  await wait(15_000);
  expect(on()).toBe(true);
  await press(SUN);
  expect(mixed).toHaveBeenCalledTimes(1);
  expect(on()).toBe(false);
  expect(spotify.nowPlaying().track?.name).toBe('One');
});

it('… as it was too when something else is played some other way, and after a restart', async () => {
  await press(MIX);
  await wait(2000);
  stop();
  stop = startLentShuffle(spotify);
  await spotify.playAlbum(SUN, sun[1]!.uri);
  await wait(2000);
  expect(on()).toBe(false);
});

it('on already, or pressed by you since: yours, and it stays; an album is shuffled too then', async () => {
  const mixed = vi.spyOn(spotify, 'playShuffled');
  await spotify.setShuffle(true);
  await press(MIX);
  await press(SUN);
  expect(on()).toBe(true);
  expect(mixed).toHaveBeenLastCalledWith(SUN);
  await spotify.setShuffle(false);
  await press(MIX);
  await pressShuffle(spotify, () => {});
  await pressShuffle(spotify, () => {});
  await press(SUN);
  await wait(3000);
  expect(on()).toBe(true);
});

it('refused (another record is locked): Shuffle isn’t left on', async () => {
  await spotify.playAlbum(SUN);
  vi.spyOn(spotify, 'playShuffled').mockImplementation(() => spotify.setShuffle(true));
  await press(MIX);
  await wait(12_000);
  expect(on()).toBe(false);
});
