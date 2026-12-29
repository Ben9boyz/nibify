// One press selects a song, the second plays it, as in Spotify (src/lib/twice.ts), in an opened record and beside the turntable.
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { twice } from '../src/lib/twice';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const U = 'spotify:album:sun';

it('twice: the first press selects, the second plays; on its number one does, and Enter', () => {
  document.body.innerHTML = '<button><span class="n">1</span><span class="t">One</span></button>';
  const b = document.querySelector('button')!;
  const play = vi.fn();
  b.onclick = twice(play);
  const at = (sel: string, detail: number) => b.querySelector(sel)!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
  at('.t', 1);
  expect(play).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(b);
  at('.t', 2);
  expect(play).toHaveBeenCalledTimes(1);
  at('.t', 3);
  expect(play).toHaveBeenCalledTimes(1);
  at('.n', 1);
  expect(play).toHaveBeenCalledTimes(2);
  b.click();
  expect(play).toHaveBeenCalledTimes(3);
});

it('an opened record: a press marks the one song and nothing more, Shift goes on from it, two presses play', async () => {
  const songs = ['One', 'Two', 'Three'].map((n, i) => ({ ...fakeTrack(n, U), disc: 1, n: i + 1 }));
  const spotify = createFakeSpotify({ albums: [{ uri: U, name: 'Sun', artists: [], coverUrl: null, songs }] });
  const played = vi.spyOn(spotify, 'playAlbum');
  render(AlbumDrop, { spotify, uri: U, name: 'Sun', by: 'A', coverUrl: null, onclose: () => {} } as never);
  const row = async (n: string) => screen.findByTitle(`Play from ${n}`);
  await fireEvent.click(await row('One'), { detail: 1 });
  expect((await row('One')).getAttribute('aria-pressed')).toBe('true');
  expect((await row('Two')).getAttribute('aria-pressed')).toBe('false');
  expect(screen.queryByRole('toolbar', { name: 'The songs you picked' })).toBeNull();
  await fireEvent.click(await row('Two'), { detail: 1 });
  expect((await row('One')).getAttribute('aria-pressed')).toBe('false');
  expect(played).not.toHaveBeenCalled();
  await fireEvent.click(await row('Three'), { detail: 1, shiftKey: true });
  expect(await screen.findByText('2 songs')).toBeTruthy();
  await fireEvent.click(await row('One'), { detail: 1 });
  await fireEvent.click(await row('One'), { detail: 2 });
  await waitFor(() => expect(played).toHaveBeenCalledWith(U, songs[0]!.uri));
});
