// What an open album tells of each song (src/parts/AlbumDrop.svelte): how much it's played, by everyone and by you, and its guests.
import { render, screen } from '@testing-library/svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { setPlaysSource } from '../src/lib/plays';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

it('names a guest once and never the artist, and says how much each song is played', async () => {
  const uri = 'spotify:album:sun';
  const band = { name: 'Sea Band', uri: 'spotify:artist:sea' };
  const guest = { name: 'Guest Star', uri: 'spotify:artist:guest' };
  const song = (name: string, n: number, more = {}) => ({ ...fakeTrack(name, uri, 100_000), artists: [band], disc: 1, n, ...more });
  const songs = [song('Alone', 1, { streams: 84_104_223, explicit: true }), song('Together', 2, { artists: [band, guest], streams: 8_410_422 }), song('Told (feat. Guest Star)', 3, { artists: [band, guest] })];
  const crew = ['Ada', 'Bo', 'Cy', 'Dee', 'Eve'].map((name) => ({ name, uri: `spotify:artist:${name}` }));
  songs.push(song('Everyone', 4, { artists: [band, ...crew] }));
  setPlaysSource(async () => [{ u: songs[0]!.uri }, { u: songs[0]!.uri }]);
  const spotify = createFakeSpotify({ albums: [{ uri, name: 'Sun', artists: [band], coverUrl: null, date: '2021-03-04', songs }] });
  render(AlbumDrop, { spotify, uri, shown: { name: 'Sun', coverUrl: null }, onclose: () => {} } as never);
  await screen.findByText('Together');
  await vi.waitFor(() => expect(screen.getByText('You 2×')).toBeTruthy());
  expect(document.querySelector('.crew .a')!.textContent).toBe('with Ada, Bo, Cy, Dee, Eve');
  expect(document.querySelector('.meta')!.textContent!.replace(/\u00a0/g, ' ')).toBe('2021 · 4 songs · 6:40 · 2 plays by you · 92.5M on Spotify');
  const said = [...document.querySelectorAll('.song')].map((r) => [r.querySelector('.a')?.textContent ?? '', r.querySelector('.all')?.textContent, !!r.querySelector('.e'), r.querySelector<HTMLElement>('.known i')!.style.width]);
  expect(said.map((s) => s.slice(0, 3))).toEqual([['', '84.1M', true], ['with Guest Star', '8.4M', false], ['', '', false], ['with Ada, Bo, Cy, Dee, Eve', '', false]]);
  expect(said.map((s) => Math.round(parseFloat(s[3] as string)))).toEqual([100, 10, 0, 0]);
});
