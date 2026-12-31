// Closing the full-screen turntable over Spotify's own big view (src/lib/fullscreen.ts, film.ts): none of that view is seen.
import { fireEvent, waitFor } from '@testing-library/svelte';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

let stop = () => {};
const theirs = () => document.querySelector<HTMLElement>('#theirs')!;
const ours = () => document.querySelector<HTMLElement>('#nibify-full');
/** Spotify's own full-screen button, which nibify leaves alone */
const pressed = vi.fn();

beforeEach(() => {
  pressed.mockClear();
  document.body.innerHTML = '<div class="Root__main-view"></div><div class="Root__now-playing-bar"><button data-testid="fullscreen-mode-button" aria-label="Enter Full screen"></button></div><div id="theirs"><p>Spotify’s own</p></div>';
  document.querySelector('button')!.addEventListener('click', pressed);
  const spotify = createFakeSpotify();
  spotify.play([{ ...fakeTrack('Morning', 'spotify:album:sun', 200_000), videoLink: 'x' }], 'spotify:album:sun');
  stop = startFullScreen(spotify, { tickMs: 10 });
});
afterEach(async () => {
  stop();
  await new Promise((r) => setTimeout(r));
  document.body.innerHTML = '';
});

it('closed over it: your page is back at once, and Spotify’s big view put away behind it', async () => {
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

it('Spotify’s big view isn’t opened for the turntable, a music video or not', async () => {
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
