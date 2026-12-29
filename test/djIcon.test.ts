// The DJ button wears Spotify's own picture once it has been seen (src/lib/djIcon.ts, src/parts/BarDj.svelte).
import { render, waitFor } from '@testing-library/svelte';
import BarDj from '../src/parts/BarDj.svelte';
import { readDjIcon } from '../src/lib/djIcon';
import { createFakeSpotify } from '../src/spotify/fake';

const LINES = 'M8 1.5a6.5 6.5 0 1 0 0 13z';

it('takes the picture from Spotify’s button while the DJ is on, and keeps it when that goes', async () => {
  const spotify = createFakeSpotify();
  const { container } = render(BarDj, { spotify });
  expect(container.querySelector('.nib-bar-dj svg')).toBeTruthy();
  document.body.insertAdjacentHTML('beforeend', `<div class="main-nowPlayingBar-extraControls"><span><button><div><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="${LINES}"></path></svg></div></button></span></div>`);
  await waitFor(() => expect(container.querySelector('.nib-bar-dj')).toBeNull(), { timeout: 3000 });
  document.querySelector('.main-nowPlayingBar-extraControls')!.remove();
  await waitFor(() => expect(container.querySelector('.nib-bar-dj path')?.getAttribute('d')).toBe(LINES), { timeout: 3000 });
  expect(container.querySelector('.nib-bar-dj svg')?.getAttribute('viewBox')).toBe('0 0 16 16');
  expect(readDjIcon(spotify.stored('nibify:dj-icon'))).toEqual({ box: '0 0 16 16', paths: [{ d: LINES, rule: 'evenodd' }] });
});

it('takes nothing that isn’t a drawing', () => {
  expect(readDjIcon('{"box":"0 0 16 16","paths":[]}')).toBeNull();
  expect(readDjIcon('{"box":"<b>","paths":[{"d":"M0 0"}]}')).toBeNull();
  expect(readDjIcon('nonsense')).toBeNull();
});
