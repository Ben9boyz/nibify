// Where you left off in an album or a playlist (src/lib/leftOff.ts), and the drop-down's Continue.
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { goOn, leftOff, startLeftOff } from '../src/lib/leftOff';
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
