// Nibify's full screen in Spotify's own whole screen (src/lib/whole.ts): in it, not over it, and out of it again.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { filmReport } from '../src/lib/film';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { say } from '../src/lib/say';
import { settings } from '../src/lib/settings.svelte';
import { screenReport, wholeOn } from '../src/lib/whole';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

let given: Element | null = null;
let stop = () => {};
let spotify: ReturnType<typeof createFakeSpotify>;
const theirs = () => document.querySelector<HTMLElement>('#theirs')!;
const ours = () => document.querySelector<HTMLElement>('#nibify-full');
const give = (el: Element | null) => ((given = el), document.dispatchEvent(new Event('fullscreenchange')));
const pressed = vi.fn();

beforeEach(() => {
  pressed.mockClear();
  given = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => given });
  document.exitFullscreen = async () => void give(null);
  document.body.innerHTML = '<div class="Root__main-view"></div><div class="Root__now-playing-bar"><button data-testid="fullscreen-mode-button" aria-label="Enter Full screen"></button></div><div id="theirs"><p>Spotify’s own</p></div>';
  document.querySelector('button')!.addEventListener('click', () => (pressed(), setTimeout(() => give(theirs()), 20)));
  spotify = createFakeSpotify();
  spotify.play([{ ...fakeTrack('Morning', 'spotify:album:sun', 200_000), videoLink: 'x' }], 'spotify:album:sun');
  settings.wholeScreen = true;
  stop = startFullScreen(spotify, { tickMs: 10 });
});
afterEach(async () => {
  stop();
  // (left for good, before the next one)
  await waitFor(() => expect(wholeOn()).toBe(false));
  await new Promise((r) => setTimeout(r));
  document.body.innerHTML = '';
  delete (document as { fullscreenElement?: unknown }).fullscreenElement;
});

it('opens in Spotify’s whole screen, with what comes over it, and leaves that as it closes', async () => {
  openFullScreen();
  await waitFor(() => expect(pressed).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(ours()!.parentElement).toBe(theirs()));
  expect(wholeOn()).toBe(true);
  // (the browser lets nothing outside it be pressed)
  say('A line');
  await waitFor(() => expect(theirs().contains(document.querySelector('.nib-say'))).toBe(true));
  await waitFor(() => expect(theirs().querySelector('p')!.classList.contains('nib-asleep')).toBe(true));
  await fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(given).toBeNull());
  await waitFor(() => expect(ours()).toBeNull());
  await waitFor(() => expect(wholeOn()).toBe(false));
  expect(document.querySelector('.nib-say')!.parentElement).toBe(document.body);
  expect(document.querySelector('.nib-asleep')).toBeNull();
  expect(screenReport()).toMatch(/^on after \d+ ms, given to div.*off again$/);
});

it('Spotify’s big view, left behind by its whole screen, is put away before the turntable uncovers the window', async () => {
  openFullScreen();
  await waitFor(() => expect(wholeOn()).toBe(true));
  theirs().getBoundingClientRect = () => ({ width: innerWidth, height: innerHeight }) as DOMRect;
  await fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(given).toBeNull());
  await new Promise((r) => setTimeout(r, 150));
  expect(ours()!.parentElement).toBe(document.body);
  expect(ours()!.className).toMatch(/nib-closing.*nib-cover|nib-cover.*nib-closing/);
  theirs().getBoundingClientRect = () => ({ width: 0, height: 0 }) as DOMRect;
  await waitFor(() => expect(ours()).toBeNull());
});

it('left by you in Spotify: the turntable goes with it', async () => {
  openFullScreen();
  await waitFor(() => expect(wholeOn()).toBe(true));
  give(null);
  await waitFor(() => expect(ours()).toBeNull());
});

it('closed before it had come: off again as soon as it has', async () => {
  openFullScreen();
  await fireEvent.keyDown(window, { key: 'Escape' });
  await new Promise((r) => setTimeout(r, 200));
  expect(given).toBeNull();
  expect(wholeOn()).toBe(false);
});

it('closed and opened again at once: on again, once it has been left', async () => {
  openFullScreen();
  await waitFor(() => expect(wholeOn()).toBe(true));
  document.exitFullscreen = () => new Promise((r) => setTimeout(() => (give(null), r()), 40));
  await fireEvent.keyDown(window, { key: 'Escape' });
  openFullScreen();
  await waitFor(() => expect(pressed).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(ours()?.parentElement).toBe(theirs()));
  await new Promise((r) => setTimeout(r, 100));
  expect(ours()?.parentElement).toBe(theirs());
  expect(wholeOn()).toBe(true);
});

it('Spotify’s was on already: the turntable lies in it, and not behind', async () => {
  give(theirs());
  openFullScreen();
  await waitFor(() => expect(ours()!.parentElement).toBe(theirs()));
  expect(pressed).not.toHaveBeenCalled();
});

it('Spotify drew its view anew: the turntable is put back in it', async () => {
  openFullScreen();
  await waitFor(() => expect(ours()!.parentElement).toBe(theirs()));
  theirs().innerHTML = '<b>new</b>';
  await waitFor(() => expect(ours()?.parentElement).toBe(theirs()));
});

it('told to fill the window only, or where Spotify hasn’t the button: as it was', async () => {
  settings.wholeScreen = false;
  openFullScreen();
  await new Promise((r) => setTimeout(r, 60));
  expect(pressed).not.toHaveBeenCalled();
  expect(ours()!.parentElement).toBe(document.body);
});

it('a video comes and goes in it, with no view opened or closed; its switch is brought out by the mouse', async () => {
  openFullScreen();
  await waitFor(() => expect(wholeOn()).toBe(true));
  const v = document.createElement('video');
  for (const [k, value] of Object.entries({ readyState: 4, videoWidth: 1280, videoHeight: 720, duration: 210, muted: false })) Object.defineProperty(v, k, { configurable: true, value });
  v.getBoundingClientRect = () => ({ width: innerWidth, height: innerHeight, left: 0, top: 0 }) as DOMRect;
  theirs().addEventListener('mousemove', () => {
    if (theirs().querySelector('.sw')) return;
    theirs().insertAdjacentHTML('beforeend', '<button class="sw">Switch to video</button>');
    const b = theirs().querySelector('.sw')!;
    b.addEventListener('click', () => (v.isConnected ? (v.remove(), (b.textContent = 'Switch to video')) : (theirs().append(v), (b.textContent = 'Switch to audio'))));
  });
  await fireEvent.click(await screen.findByRole('button', { name: 'Music video' }));
  await waitFor(() => expect(document.querySelector('.full.aside')).toBeTruthy(), { timeout: 3000 });
  expect(theirs().querySelector('.nib-asleep')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Back to the record', hidden: true })).toBeNull();
  await fireEvent.keyDown(window, { key: 'Escape' });
  expect(document.querySelector('.full.aside')).toBeNull();
  await waitFor(() => expect(v.isConnected).toBe(false));
  expect(given).toBe(theirs());
  expect(pressed).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(filmReport()).toContain("turned off: Spotify's switch"));
}, 8000);

it('in the window too: your page is back at once, and Spotify’s big view put away behind it', async () => {
  settings.wholeScreen = false;
  openFullScreen();
  await waitFor(() => expect(ours()!.classList.contains('nib-risen')).toBe(true));
  const main = document.querySelector<HTMLElement>('.Root__main-view')!;
  main.style.display = 'none';
  theirs().className = 'Root__cinema-view';
  theirs().innerHTML = '<button aria-label="Minimize Now Playing view"></button>';
  // (Spotify takes its time, and has the view there a moment longer than your page is back)
  const still: boolean[] = [];
  theirs().querySelector('button')!.addEventListener('click', () => setTimeout(() => ((main.style.display = ''), setTimeout(() => (still.push(document.body.classList.contains('nib-back')), theirs().remove()), 250)), 400));
  await fireEvent.keyDown(window, { key: 'Escape' });
  await new Promise((r) => setTimeout(r, 100));
  expect(ours()).toBeNull();
  expect(document.body.classList.contains('nib-back')).toBe(true);
  await waitFor(() => expect(document.body.classList.contains('nib-back')).toBe(false), { timeout: 3000 });
  expect(still).toEqual([true]);
  expect(main.style.display).toBe('');
  expect(pressed).not.toHaveBeenCalled();
});

it('without the whole screen, Spotify’s big view isn’t opened for the turntable, a music video or not', async () => {
  settings.wholeScreen = false;
  document.body.insertAdjacentHTML('beforeend', '<div class="Root__right-sidebar"><button aria-label="Expand Now Playing view"></button></div>');
  const expand = vi.fn();
  document.querySelector('.Root__right-sidebar button')!.addEventListener('click', expand);
  openFullScreen();
  await waitFor(() => expect(ours()!.classList.contains('nib-risen')).toBe(true));
  await new Promise((r) => setTimeout(r, 1700));
  expect(expand).not.toHaveBeenCalled();
  await fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(ours()).toBeNull());
  expect(document.body.classList.contains('nib-back')).toBe(false);
});

it('a Spotify whose big view has no name: known by its place beside the page, and waited for just the same', async () => {
  settings.wholeScreen = false;
  openFullScreen();
  await waitFor(() => expect(ours()!.classList.contains('nib-risen')).toBe(true));
  const main = document.querySelector<HTMLElement>('.Root__main-view')!;
  main.style.display = 'none';
  const view = document.createElement('div');
  view.className = 'xYz';
  view.getBoundingClientRect = () => new DOMRect(0, 0, innerWidth, innerHeight);
  view.innerHTML = '<button aria-label="Minimize Now Playing view"></button>';
  main.after(view);
  view.querySelector('button')!.addEventListener('click', () => setTimeout(() => ((main.style.display = ''), view.remove()), 400));
  await fireEvent.keyDown(window, { key: 'Escape' });
  expect(view.classList.contains('Root__cinema-view')).toBe(true);
  await new Promise((r) => setTimeout(r, 200));
  expect(document.body.classList.contains('nib-back')).toBe(true);
  expect(main.style.display).toBe('none');
  await waitFor(() => expect(document.body.classList.contains('nib-back')).toBe(false), { timeout: 3000 });
  expect(main.style.display).toBe('');
});
