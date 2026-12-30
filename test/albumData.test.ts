// What an open album tells of each song (src/parts/AlbumDrop.svelte): how much it's played, by everyone and by you, and its guests.
import { fireEvent, render, screen } from '@testing-library/svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { setPlaysSource } from '../src/lib/plays';
import { flipColumn, settings, loadSettings } from '../src/lib/settings.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

beforeEach(() => {
  settings.albumWithout = [];
  settings.listWithout = [];
});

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
  expect(document.querySelector('.crew .a')!.textContent).toBe('Ada, Bo, Cy, Dee, Eve');
  expect(document.querySelector('.meta')!.textContent!.replace(/\u00a0/g, ' ')).toBe('2021 · 4 songs · 6:40 · 2 plays by you · 92.5M on Spotify');
  const said = [...document.querySelectorAll('.song')].map((r) => [r.querySelector('.a')?.textContent ?? '', r.querySelector('.all')?.textContent, !!r.querySelector('.e'), r.querySelector<HTMLElement>('.known i')!.style.width]);
  expect(said.map((s) => s.slice(0, 3))).toEqual([['', '84.1M', true], ['Guest Star', '8.4M', false], ['', '', false], ['Ada, Bo, Cy, Dee, Eve', '', false]]);
  expect(said.map((s) => Math.round(parseFloat(s[3] as string)))).toEqual([100, 10, 0, 0]);
});

it('a playlist has them in columns, sorted by them, and each can be left out', async () => {
  const uri = 'spotify:playlist:mix';
  const songs = ['Quiet', 'Loud', 'Unknown'].map((name) => ({ ...fakeTrack(name, 'spotify:album:sun', 100_000), addedAt: 1 }));
  setPlaysSource(async () => [{ u: songs[0]!.uri }]);
  const spotify = createFakeSpotify({ playlists: [{ uri, name: 'Mix', songs }], streams: { [songs[0]!.uri]: 1_000_000, [songs[1]!.uri]: 4_000_000 } });
  const asked = vi.spyOn(spotify, 'playlistStreams');
  const open = () => render(AlbumDrop, { spotify, uri, shown: { name: 'Mix', coverUrl: null }, onclose: () => {} } as never);
  const heads = () => [...document.querySelectorAll('.th [role=columnheader]')].map((h) => h.textContent!.trim());
  const rows = () => [...document.querySelectorAll('.song')].map((r) => `${r.querySelector('.nm')!.textContent} ${r.querySelector('.st')?.textContent}`);
  const { unmount } = open();
  await vi.waitFor(() => expect(rows()).toEqual(['Quiet 1M', 'Loud 4M', 'Unknown ']));
  expect(heads()).toEqual(['#', 'Title', 'Album', 'Date added', 'Spotify plays', 'Your plays', '']);
  await fireEvent.click(screen.getByRole('button', { name: 'Spotify plays' }));
  expect(rows()).toEqual(['Loud 4M', 'Quiet 1M', 'Unknown ']);
  await fireEvent.click(screen.getByRole('button', { name: "The playlist's own order" }));
  // (right-clicked, the headings say which columns there are, and stay open as they're pressed)
  await fireEvent.contextMenu(screen.getByRole('button', { name: 'Album' }));
  await fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Album' }));
  await fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Length' }));
  expect(heads()).toEqual(['#', 'Title', 'Date added', 'Spotify plays', 'Your plays', '']);
  expect(screen.getByRole('menuitemcheckbox', { name: 'Album' }).getAttribute('aria-checked')).toBe('false');
  await fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Album' }));
  await fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Length' }));
  await fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  unmount();
  for (const c of ['album', 'added', 'bar', 'streams', 'plays', 'length'] as const) flipColumn('listWithout', c);
  asked.mockClear();
  open();
  await vi.waitFor(() => expect(rows()).toHaveLength(3));
  expect(heads()).toEqual(['#', 'Title', '']);
  expect(asked).not.toHaveBeenCalled();
});

it('how often you’ve played each is off until it’s asked for; asked for, it stays', () => {
  localStorage.setItem('nibify:settings', JSON.stringify({ albumWithout: ['bar'] }));
  expect(loadSettings()).toMatchObject({ albumWithout: ['bar', 'plays'], listWithout: ['plays'] });
  localStorage.setItem('nibify:settings', JSON.stringify({ albumWithout: ['bar'], playsAsked: true }));
  expect(loadSettings()).toMatchObject({ albumWithout: ['bar'], listWithout: [] });
});
