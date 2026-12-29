// Where you left off in an album or a playlist (src/lib/leftOff.ts), and the drop-down's Continue.
import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { cutsIn, farIn, goOn, leftOff, onPlaces, startLeftOff } from '../src/lib/leftOff';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

const SUN = 'spotify:album:sun';
const MOON = 'spotify:album:moon';
const song = (name: string, album: string, n: number) => ({ ...fakeTrack(name, album, 200_000), n, disc: 1 });
const sun = [song('One', SUN, 1), song('Two', SUN, 2), song('Three', SUN, 3)];
const moon = [song('Crater', MOON, 1), song('Dust', MOON, 2)];
const album = (uri: string, name: string, songs: typeof sun) => ({ uri, name, artists: [{ name: 'The Fakes', uri: 'spotify:artist:fakes' }], coverUrl: null, songs });

let spotify: FakeSpotify;
let stop = () => {};
/** listened on for this long, in Spotify's own time */
const listen = (ms: number) => {
  for (let t = 0; t < ms; t += 1000) {
    vi.advanceTimersByTime(1000);
    const now = spotify.nowPlaying();
    if (!now.paused) spotify.playTo(now.positionMs + 1000);
  }
};
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.clear();
  spotify = createFakeSpotify({ albums: [album(SUN, 'Sun', sun), album(MOON, 'Moon', moon)] });
  stop = startLeftOff(spotify);
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

it('knows the song and how far, after another record and after Spotify starts again', () => {
  spotify.play(sun, SUN, 1);
  listen(60_000);
  spotify.play(moon, MOON);
  listen(40_000);
  const there = leftOff(SUN, sun)!;
  expect(there).toMatchObject({ song: sun[1]!.uri, index: 1 });
  expect(there.ms).toBeGreaterThan(50_000);
  stop();
  stop = startLeftOff(spotify);
  expect(leftOff(SUN, sun)).toMatchObject({ index: 1 });
  expect(leftOff(MOON, moon)).toMatchObject({ index: 0 }); // (the one playing as it closed too)
});

it('Play pressed by mistake, shuffling and a song queued in between leave the place as it was', () => {
  spotify.play(sun, SUN, 1);
  listen(60_000);
  spotify.play(moon, MOON);
  listen(6000);
  spotify.play(sun, SUN, 0);
  listen(12_000);
  spotify.play(moon, MOON);
  expect(leftOff(SUN, sun)).toMatchObject({ index: 1 });
  void spotify.setShuffle(true);
  spotify.play(sun, SUN, 2);
  listen(60_000);
  void spotify.setShuffle(false);
  spotify.play([moon[0]!], SUN);
  listen(60_000);
  expect(leftOff(SUN, sun)).toMatchObject({ index: 1 });
});

it('nothing to go back to: hardly begun, heard to its end, or no longer in it', () => {
  spotify.play(sun, SUN, 0);
  listen(26_000);
  expect(leftOff(SUN, sun)).toBeNull();
  spotify.play(sun, SUN, 2);
  listen(190_000);
  expect(leftOff(SUN, sun)).toBeNull();
  spotify.play(moon, MOON, 1);
  listen(60_000);
  expect(leftOff(MOON, moon)).toMatchObject({ index: 1 });
  expect(leftOff(MOON, moon.slice(0, 1))).toBeNull();
});

it('goes on from there in its own order; a lock that keeps another record on has nothing wound', async () => {
  void spotify.setShuffle(true);
  await goOn(spotify, SUN, { song: sun[1]!.uri, ms: 90_000, at: 1 });
  expect(spotify.nowPlaying()).toMatchObject({ contextUri: SUN, shuffle: false, positionMs: 88_000 });
  expect(spotify.nowPlaying().track!.name).toBe('Two');
  vi.spyOn(spotify, 'playAlbum').mockResolvedValue();
  const seek = vi.spyOn(spotify, 'seek');
  const going = goOn(spotify, MOON, { song: moon[1]!.uri, ms: 90_000, at: 1 });
  await vi.advanceTimersByTimeAsync(4000);
  await going;
  expect(seek).not.toHaveBeenCalled();
});

it('a broken note is no note', () => {
  stop();
  localStorage.setItem('nibify:left-off', JSON.stringify({ [SUN]: { song: 5 }, [MOON]: null }));
  localStorage.setItem('nibify:left-off-now', '{nonsense');
  stop = startLeftOff(spotify);
  expect(leftOff(SUN, sun)).toBeNull();
});

it("the drop-down offers it while it isn't playing, and pressed it plays on", async () => {
  spotify.play(sun, SUN, 1);
  listen(60_000);
  render(AlbumDrop, { spotify, uri: SUN, onclose: () => {} });
  await screen.findByText('Three');
  expect(screen.queryByText(/Continue/)).toBeNull();
  spotify.play(moon, MOON);
  const on = await waitFor(() => screen.getByRole('button', { name: 'Continue: Two' }));
  await fireEvent.click(on);
  await waitFor(() => expect(spotify.nowPlaying()).toMatchObject({ contextUri: SUN }));
  await waitFor(() => expect(screen.queryByText(/Continue/)).toBeNull());
  expect(spotify.nowPlaying().positionMs).toBeGreaterThan(50_000);
});

// "Left halfway", in the 2D view's sort menus (nibHalf in the vendored accueil/index.js), reads what's kept here.
const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const { nibHalf } = new Function(`${code.slice(code.indexOf('const NIB_EDGE'), code.indexOf('const nibNoHalf'))} return { nibHalf };`)() as any;
const cards = [{ uri: MOON, sub: 'The Fakes' }, { uri: 'spotify:album:never', sub: 'x' }, { uri: SUN, sub: 'The Fakes' }];
const half = () => nibHalf(cards).map((c: any) => [c.uri, c.sub]);

it('Left halfway: the ones stopped partway through, the latest first', () => {
  expect(half()).toEqual([]);
  spotify.play(moon, MOON, 0);
  listen(60_000);
  spotify.play(sun, SUN, 1);
  listen(60_000);
  expect(half()).toEqual([[SUN, 'Two · The Fakes'], [MOON, 'Crater · The Fakes']]);
});

it('Left halfway: not one hardly begun, nor one played to its end; the start of a later song counts', () => {
  spotify.play(sun, SUN, 0);
  listen(26_000);
  expect(half()).toEqual([]);
  spotify.play(sun, SUN, 2);
  listen(194_000);
  expect(half()).toEqual([]);
  spotify.play(moon, MOON, 0);
  listen(60_000);
  spotify.next();
  listen(6000);
  expect(half()).toEqual([[MOON, 'Dust · The Fakes']]);
});

it('how far through the whole record, all of it once it is played to its end, and cleared', async () => {
  await spotify.setShuffle(false);
  spotify.play(sun, SUN, 1);
  listen(25_000);
  await vi.advanceTimersByTimeAsync(0);
  listen(75_000);
  // (the first song's 200 s and 100 s of the second, of 600 s)
  expect(farIn(SUN)).toBeCloseTo(0.5, 1);
  expect(cutsIn(SUN).length).toBeGreaterThan(0);
  expect(cutsIn(SUN).every((c) => c > 0 && c < 1)).toBe(true);
  const heard = vi.fn();
  const off = onPlaces(heard);
  spotify.next();
  listen(196_000);
  expect(farIn(SUN)).toBe(1);
  expect(heard).toHaveBeenCalled();
  window.dispatchEvent(new CustomEvent('nibify:clear-place', { detail: { uri: SUN } }));
  expect(farIn(SUN)).toBeNull();
  expect(localStorage.getItem('nibify:left-off-now')).toBe('{}');
  off();
});

it('hardly begun, there is nothing to show', async () => {
  spotify.play(moon, MOON);
  listen(25_000);
  await vi.advanceTimersByTimeAsync(0);
  expect(farIn(MOON)).toBeNull();
});
