import { afterEach, beforeEach, expect, it } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/svelte';
import { coverReport, editDetails, editReport, opening, showCover } from '../src/lib/bigCover';
import { hugeCover } from '../src/lib/imageUrl';
import { createFakeSpotify } from '../src/spotify/fake';

const URL = 'https://i.scdn.co/image/ab67616d00001e02aaaa';
beforeEach(() => (document.body.innerHTML = '<div class="Root__main-view"></div><b id="from"></b>'));
afterEach(() => document.body.classList.remove('nib-menu-quiet'));
const from = () => document.querySelector('#from')!;
const big = () => document.querySelector('[role="dialog"]');

it("an album's cover shows large, its finest copy over the usual one, and Esc closes only that", async () => {
  showCover(URL, 'Blue', from());
  await waitFor(() => expect(big()?.getAttribute('aria-label')).toMatch(/Blue/));
  expect([...big()!.querySelectorAll('img')].map((i) => i.src)).toEqual(['https://i.scdn.co/image/ab67616d0000b273aaaa', 'https://i.scdn.co/image/ab67616d000082c1aaaa']);
  let heard = false;
  document.addEventListener('keydown', () => (heard = true), { once: true });
  await fireEvent.keyDown(document.body, { key: 'Escape' });
  await waitFor(() => expect(big()).toBeNull());
  expect(heard).toBe(false);
  expect(hugeCover('https://mosaic.scdn.co/640/ab')).toBeNull();
});

it("Edit details is Spotify's own: the item in the playlist's menu, opened out of sight", async () => {
  document.body.insertAdjacentHTML('beforeend', '<span data-nib-menu-host></span>');
  window.addEventListener('nibify:menu', (e) => {
    expect((e as CustomEvent).detail.uri).toBe('spotify:playlist:p');
    expect(document.body.classList.contains('nib-menu-quiet')).toBe(true);
    document.body.insertAdjacentHTML('beforeend', '<div role="menu"><button role="menuitem">Add to queue</button><button role="menuitem">Edit details</button></div>');
    [...document.querySelectorAll('[role="menuitem"]')].at(-1)!.addEventListener('click', () => document.body.insertAdjacentHTML('beforeend', '<div role="dialog" aria-modal="true"></div>'));
  }, { once: true });
  const spotify = createFakeSpotify();
  const at = spotify.location();
  expect(await editDetails(spotify, 'spotify:playlist:p', from(), 'Mine')).toBe(true);
  expect(editReport()).toBe("by its menu's Edit details");
  expect(spotify.location()).toBe(at);
  expect(document.body.classList.contains('nib-menu-quiet')).toBe(false);
});

it('where no menu can be opened, by the cover on its own page', async () => {
  document.querySelector('.Root__main-view')!.innerHTML = '<div class="main-entityHeader-imageContainer"><button></button></div>';
  document.querySelector('button')!.addEventListener('click', () => document.body.insertAdjacentHTML('beforeend', '<div role="dialog" aria-modal="true"></div>'));
  const spotify = createFakeSpotify();
  expect(await editDetails(spotify, 'spotify:playlist:p', from(), 'Mine')).toBe(true);
  expect(spotify.location()).toBe('/playlist/p');
  expect(editReport()).toMatch(/by the cover on its page/);
  // (its window shut: back to where you were, and what changed is read again)
  let read = '';
  window.addEventListener('nibify:edited', (e) => (read = (e as CustomEvent).detail), { once: true });
  document.querySelector('[role="dialog"]')!.remove();
  await waitFor(() => expect(spotify.location()).not.toBe('/playlist/p'));
  await waitFor(() => expect(read).toBe('spotify:playlist:p'));
});

it("the page that's still there may be another playlist's: its cover isn't pressed", async () => {
  const main = document.querySelector('.Root__main-view')!;
  const head = (name: string) => `<div class="main-entityHeader-container"><button data-testid="edit-image-button"></button><h1>${name}</h1></div>`;
  main.innerHTML = head('Another');
  let wrong = false;
  main.querySelector('button')!.addEventListener('click', () => (wrong = true));
  const done = editDetails(createFakeSpotify(), 'spotify:playlist:p', from(), 'Mine');
  setTimeout(() => {
    main.innerHTML = head('Mine');
    main.querySelector('button')!.addEventListener('click', () => document.body.insertAdjacentHTML('beforeend', '<dialog open></dialog>'));
  }, 120);
  expect(await done).toBe(true);
  expect(wrong).toBe(false);
});

it('opened under the sleeve: the sleeve stays, with an opening where it stands, till it is shut', async () => {
  document.body.insertAdjacentHTML('beforeend', '<span data-nib-menu-host></span><div class="nib-pull" role="dialog"></div>');
  const theirs = document.querySelector('.Root__main-view')!;
  const sleeve = document.querySelector<HTMLElement>('.nib-pull')!;
  window.addEventListener('nibify:menu', () => {
    document.body.insertAdjacentHTML('beforeend', '<div role="menu"><button role="menuitem">Edit details</button></div>');
    document.querySelector('[role="menuitem"]')!.addEventListener('click', () => (theirs.innerHTML = '<dialog open></dialog>'));
  }, { once: true });
  document.elementFromPoint = () => sleeve;
  try {
    expect(await editDetails(createFakeSpotify(), 'spotify:playlist:p', from(), 'Mine')).toBe(true);
    expect(sleeve.classList.contains('nib-editing')).toBe(true);
    expect(editReport()).toMatch(/under the sleeve/);
    theirs.innerHTML = '';
    await waitFor(() => expect(sleeve.classList.contains('nib-editing')).toBe(false));
    expect(sleeve.style.clipPath).toBe('');
  } finally {
    delete (document as Partial<Document>).elementFromPoint;
  }
});

it('the opening is where the window stands, in the sleeve’s own measure', () => {
  const d = opening({ left: 100, top: 50, width: 800, height: 600 }, { left: 300, top: 150, right: 700, bottom: 450 });
  expect(d).toMatch(/^path\(evenodd, "M-90 -90H890V690H-90Z/);
  expect(d).toContain('M208 100H592Q600 100 600 108V392');
});

it('a second press as it comes doesn’t shut it; a later one does', async () => {
  showCover(URL, 'Blue', from());
  await waitFor(() => expect(big()).not.toBeNull());
  const veil = big()!.parentElement!;
  await fireEvent.click(veil);
  await new Promise((r) => setTimeout(r, 500));
  expect(big()).not.toBeNull();
  await fireEvent.click(veil);
  await waitFor(() => expect(big()).toBeNull());
  expect(coverReport()).toMatch(/shut after \d+ ms by a press/);
});
