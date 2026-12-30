// The line round a cover: how far through the record you are (src/lib/round.ts).
import { onRounds, roundOf, startRounds } from '../src/lib/round';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

const SUN = 'spotify:album:sun';
const MOON = 'spotify:album:moon';
const song = (name: string, album: string, n: number) => ({ ...fakeTrack(name, album, 200_000), n, disc: 1 });
const sun = [song('One', SUN, 1), song('Two', SUN, 2), song('Three', SUN, 3), song('Four', SUN, 4)];
const moon = [song('Crater', MOON, 1), song('Dust', MOON, 2)];
const album = (uri: string, songs: typeof sun) => ({ uri, name: uri, artists: [], coverUrl: null, songs });

let spotify: FakeSpotify;
let stop = () => {};
const listen = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(0);
  for (let t = 0; t < ms; t += 1000) {
    vi.advanceTimersByTime(1000);
    spotify.playTo(spotify.nowPlaying().positionMs + 1000);
  }
};
const far = (uri: string) => roundOf(uri)?.far;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  spotify = createFakeSpotify({ albums: [album(SUN, sun), album(MOON, moon)] });
  stop = startRounds(spotify);
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

it('how far you are, with where each song begins; kept after another record and a restart', async () => {
  spotify.play(sun, SUN, 1);
  await listen(100_000);
  expect(far(SUN)).toBeCloseTo(0.375, 2);
  expect(roundOf(SUN)!.cuts).toEqual([0.25, 0.5, 0.75]);
  spotify.play(moon, MOON);
  await listen(5000);
  stop();
  stop = startRounds(spotify);
  expect(far(SUN)).toBeCloseTo(0.375, 2);
});

it('shuffled, nothing is counted: no line while it plays, and what was there stays', async () => {
  spotify.play(sun, SUN, 1);
  await listen(100_000);
  await spotify.setShuffle(true);
  spotify.next();
  await listen(60_000);
  expect(roundOf(SUN)).toBeNull();
  spotify.play(moon, MOON);
  await listen(60_000);
  expect(roundOf(MOON)).toBeNull();
  expect(far(SUN)).toBeCloseTo(0.375, 1);
  spotify.play(sun, SUN);
  await listen(1000);
  expect(roundOf(MOON)).toBeNull();
});

it('played to its end it is closed; on again, it begins anew', async () => {
  spotify.play(sun, SUN, 3);
  await listen(196_000);
  expect(far(SUN)).toBe(1);
  spotify.play(moon, MOON);
  await listen(30_000);
  expect(far(SUN)).toBe(1);
  spotify.play(sun, SUN, 0);
  await listen(60_000);
  expect(far(SUN)).toBeLessThan(0.1);
});

it('the playing one has its line from the start; pressed by mistake it is not kept', async () => {
  spotify.play(moon, MOON);
  await listen(5000);
  expect(roundOf(MOON)).toMatchObject({ cuts: [0.5] });
  spotify.play(sun, SUN);
  await listen(1000);
  expect(roundOf(MOON)).toBeNull();
});

it('looked at rarely, a song that went on to its end still counts whole', async () => {
  spotify.play(sun, SUN, 1);
  await vi.advanceTimersByTimeAsync(0);
  vi.setSystemTime(Date.now() + 200_000);
  spotify.play(moon, MOON);
  expect(far(SUN)).toBe(0.5);
});

it('cleared, it is gone, and what was kept with your place before is taken over', async () => {
  stop();
  localStorage.setItem('nibify:left-off', JSON.stringify({ [MOON]: { song: 'x', ms: 1, at: 5, far: 0.4, cuts: [0.5] } }));
  stop = startRounds(spotify);
  expect(far(MOON)).toBe(0.4);
  const heard = vi.fn();
  const off = onRounds(heard);
  window.dispatchEvent(new CustomEvent('nibify:clear-place', { detail: { uri: MOON } }));
  expect(roundOf(MOON)).toBeNull();
  expect(heard).toHaveBeenCalled();
  off();
});

it('started over, where you were stays until you have listened on for a while', async () => {
  spotify.play(sun, SUN, 2);
  await listen(60_000);
  spotify.play(moon, MOON);
  await listen(1000);
  spotify.play(sun, SUN, 0);
  await listen(60_000);
  expect(far(SUN)).toBeLessThan(0.1); // (while it plays: where it is)
  spotify.play(moon, MOON);
  await listen(1000);
  expect(far(SUN)).toBeGreaterThan(0.5);
  spotify.play(sun, SUN, 0);
  await listen(130_000);
  spotify.play(moon, MOON);
  await listen(1000);
  expect(far(SUN)).toBeLessThan(0.2);
});

it('its songs could not be read the first time: asked again', async () => {
  const album = vi.spyOn(spotify, 'album').mockRejectedValueOnce(new Error('busy'));
  spotify.play(sun, SUN, 1);
  await listen(5000);
  expect(roundOf(SUN)).toBeNull();
  await listen(20_000);
  await listen(10_000);
  expect(far(SUN)).toBeGreaterThan(0.25);
  expect(album).toHaveBeenCalledTimes(2);
});

it("another edition's copy of the song counts; a song queued in between doesn't", async () => {
  spotify.play([{ ...sun[1]!, uri: 'spotify:track:copy', album: { ...sun[1]!.album, uri: 'spotify:album:deluxe' } }], SUN);
  await listen(60_000);
  expect(far(SUN)).toBeGreaterThan(0.25);
  const was = far(SUN);
  spotify.play([moon[0]!], SUN);
  await listen(60_000);
  expect(far(SUN)).toBeCloseTo(was!, 1);
});

it('closing Spotify keeps it to the moment', async () => {
  spotify.play(sun, SUN);
  await listen(44_000);
  window.dispatchEvent(new Event('pagehide'));
  stop();
  stop = startRounds(createFakeSpotify());
  expect(far(SUN)).toBeCloseTo(44 / 800, 2);
});

it('the video of a song counts as that song', async () => {
  spotify.play(sun, SUN, 1);
  await listen(100_000);
  const video = { ...sun[1]!, uri: 'spotify:track:video', name: 'Filmed', isVideo: true, songUri: sun[1]!.uri };
  spotify.play([sun[0]!, video, sun[2]!, sun[3]!], SUN, 1);
  await listen(150_000);
  expect(far(SUN)).toBeCloseTo(0.4375, 2);
});
