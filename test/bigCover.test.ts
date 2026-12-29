import { afterEach, beforeEach, expect, it } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/svelte';
import { editDetails, editReport, showCover } from '../src/lib/bigCover';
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
  expect(await editDetails(spotify, 'spotify:playlist:p', from())).toBe(true);
  expect(editReport()).toBe("by its menu's Edit details");
  expect(spotify.location()).toBe(at);
  expect(document.body.classList.contains('nib-menu-quiet')).toBe(false);
});

it('where no menu can be opened, by the cover on its own page', async () => {
  document.querySelector('.Root__main-view')!.innerHTML = '<div class="main-entityHeader-imageContainer"><button></button></div>';
  document.querySelector('button')!.addEventListener('click', () => document.body.insertAdjacentHTML('beforeend', '<div role="dialog" aria-modal="true"></div>'));
  const spotify = createFakeSpotify();
  expect(await editDetails(spotify, 'spotify:playlist:p', from())).toBe(true);
  expect(spotify.location()).toBe('/playlist/p');
  expect(editReport()).toMatch(/by the cover on its page/);
});
