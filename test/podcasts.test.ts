import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { podcastsReport, startPodcasts } from '../src/podcasts';
import { createFakeSpotify } from '../src/spotify/fake';

let stop: (() => void) | undefined;
beforeEach(() => {
  document.body.innerHTML = '<div class="Root__globalNav"><button class="custom-navlink round" aria-label="Accueil"></button><button class="custom-navlink round" aria-label="CD Shelf"></button><span id="nibify-settings"></span></div>';
});
afterEach(() => stop?.());
const button = () => document.querySelector<HTMLElement>('#nibify-podcasts')!;

it("stands right after the 3D shelf's button, made as that one is", () => {
  stop = startPodcasts(createFakeSpotify());
  expect(button().previousElementSibling?.getAttribute('aria-label')).toBe('CD Shelf');
  expect(button().className).toBe('round');
  expect(podcastsReport()).toBe("after the shelf's");
});

it("without the shelf's button it stands before nibify's own, so podcasts can always be reached; and moves over as it comes", () => {
  vi.useFakeTimers();
  document.querySelectorAll('.custom-navlink').forEach((b) => b.remove());
  stop = startPodcasts(createFakeSpotify());
  expect(button().nextElementSibling?.id).toBe('nibify-settings');
  document.querySelector('.Root__globalNav')!.insertAdjacentHTML('beforeend', '<button class="custom-navlink" aria-label="CD Shelf"></button>');
  vi.advanceTimersByTime(1100);
  expect(button().previousElementSibling?.getAttribute('aria-label')).toBe('CD Shelf');
  vi.useRealTimers();
});

it('pressed it opens podcasts, lit there; pressed again the music', () => {
  const spotify = createFakeSpotify();
  stop = startPodcasts(spotify);
  button().click();
  expect(spotify.location()).toBe('/accueil/podcasts');
  expect(button().getAttribute('aria-current')).toBe('page');
  button().click();
  expect(spotify.location()).toBe('/accueil');
  expect(button().hasAttribute('aria-current')).toBe(false);
});
