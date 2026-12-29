// A song's music video in nibify's full screen: Spotify's own video, lifted over everything, and put back.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { filmOn } from '../src/lib/film';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

function video(into: string, over: Record<string, unknown> = {}): HTMLVideoElement {
  const v = document.createElement('video');
  for (const [k, value] of Object.entries({ readyState: 4, videoWidth: 1280, videoHeight: 720, duration: 210, muted: false, currentSrc: 'blob:x', ...over })) Object.defineProperty(v, k, { configurable: true, value });
  document.querySelector(into)!.append(v);
  return v;
}
// (jsdom knows no popovers: to it they're all hidden)
const film = () => document.querySelector('.film');
const song = [fakeTrack('Morning', 'spotify:album:sun', 100_000), fakeTrack('Noon', 'spotify:album:sun', 100_000)];

describe('a music video in full screen', () => {
  let stop = () => {};
  let spotify: ReturnType<typeof createFakeSpotify>;
  const pressed = vi.fn();
  beforeEach(() => {
    pressed.mockClear();
    document.body.innerHTML = '<div class="Root__main-view"><div class="VideoPlayer__container"></div></div><div class="Root__right-sidebar"><div class="nib-np-switch"><button>Switch to video</button></div></div>';
    document.querySelector('.nib-np-switch button')!.addEventListener('click', pressed);
    spotify = createFakeSpotify();
    spotify.play(song, 'spotify:album:sun');
    stop = startFullScreen(spotify, { tickMs: 10 });
  });
  afterEach(() => {
    stop();
    document.body.innerHTML = '';
  });

  it('a Canvas, a silent preview and a video not there yet are none', () => {
    video('.Root__right-sidebar', { duration: 7, muted: true });
    video('.Root__main-view', { duration: 30, muted: true });
    video('.VideoPlayer__container', { readyState: 0 });
    expect(filmOn()).toBeNull();
    const v = video('.VideoPlayer__container');
    expect(filmOn()).toBe(v);
  });

  it('takes the window as full screen opens; Esc is back to the record, and the button brings it again', async () => {
    const v = video('.VideoPlayer__container');
    openFullScreen();
    await waitFor(() => expect(film()).toBeTruthy());
    expect(v.classList.contains('nib-film')).toBe(true);
    // (the view it's in isn't put to sleep: it wouldn't be drawn)
    expect(document.querySelector('.Root__main-view')!.classList.contains('nib-asleep')).toBe(false);
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(film()).toBeNull();
    expect(v.classList.contains('nib-film')).toBe(false);
    expect(v.hasAttribute('popover')).toBe(false);
    expect(screen.getByRole('dialog', { name: 'Now playing' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Music video' }));
    expect(film()).toBeTruthy();
    expect(pressed).not.toHaveBeenCalled();
  });

  it('is asked for, and turned off, with Spotify’s own switch', async () => {
    openFullScreen();
    await fireEvent.click(await screen.findByRole('button', { name: 'Music video' }));
    expect(pressed).toHaveBeenCalledTimes(1);
    video('.VideoPlayer__container');
    await waitFor(() => expect(film()).toBeTruthy());
    await fireEvent.click(screen.getByRole('button', { name: /Turn off video/, hidden: true }));
    expect(pressed).toHaveBeenCalledTimes(2);
    expect(film()).toBeNull();
  });

  it('no button for a song without one', () => {
    document.querySelector('.nib-np-switch')!.remove();
    openFullScreen();
    expect(screen.queryByRole('button', { name: 'Music video' })).toBeNull();
  });
});
