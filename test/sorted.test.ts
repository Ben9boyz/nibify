// A playlist's songs by one of its columns (src/lib/sorted.ts), as its headings are pressed (src/parts/AlbumDrop.svelte).
import { fireEvent, render, screen } from '@testing-library/svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { keepSort, nextSort, sorted, sortOf, type Sort } from '../src/lib/sorted';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

beforeEach(() => localStorage.clear());

const song = (name: string, durationMs: number, addedAt: number, n: number) => ({ ...fakeTrack(name, 'spotify:album:x', durationMs), n, disc: 1, addedAt });
const SONGS = [song('Song 10', 3000, 1, 1), song('song 2', 1000, 3, 2), song('Åse', 3000, 2, 3)];
const by = (sort: Sort | null, plays = new Map<string, number>()) => sorted(SONGS, sort, plays).map((s) => s.name);

it('sorts names as people do, dates and plays from the newest and most, and leaves ties in order', () => {
  expect(by(null)).toEqual(['Song 10', 'song 2', 'Åse']);
  expect(by({ by: 'title', back: false }).indexOf('song 2')).toBeLessThan(by({ by: 'title', back: false }).indexOf('Song 10'));
  expect(by({ by: 'added', back: false })).toEqual(['song 2', 'Åse', 'Song 10']);
  expect(by({ by: 'length', back: false })).toEqual(['song 2', 'Song 10', 'Åse']);
  expect(by({ by: 'length', back: true })).toEqual(['Song 10', 'Åse', 'song 2']);
  expect(by({ by: 'plays', back: false }, new Map([[SONGS[2]!.uri, 4]]))[0]).toBe('Åse');
});

it("keeps an artist's songs together, by album", () => {
  const of = (artist: string, album: string, n: number) => ({ ...song(`${artist} ${n}`, 1, 1, n), artists: [{ name: artist, uri: '' }], album: { name: album, uri: '' } });
  const songs = [of('Bea', 'Z', 1), of('abe', 'B', 2), of('Bea', 'A', 3), of('abe', 'B', 4)];
  expect(sorted(songs, { by: 'artist', back: false }, new Map()).map((s) => s.n)).toEqual([2, 4, 3, 1]);
});

it('goes one way, the other, then back to the playlist’s own', () => {
  const one = nextSort(null, 'title');
  const two = nextSort(one, 'title');
  expect([one, two]).toEqual([{ by: 'title', back: false }, { by: 'title', back: true }]);
  const artist = nextSort(two, 'title');
  expect(artist).toEqual({ by: 'artist', back: false });
  expect(nextSort(nextSort(artist, 'artist'), 'artist')).toBeNull();
  expect(nextSort({ by: 'album', back: true }, 'album')).toBeNull();
  expect(nextSort(two, 'album')).toEqual({ by: 'album', back: false });
});

it('its headings sort it, and say which way', async () => {
  const spotify = createFakeSpotify({ start: '/accueil', playlists: [{ uri: 'spotify:playlist:p', name: 'Mood', songs: SONGS }] });
  render(AlbumDrop, { spotify, uri: 'spotify:playlist:p', onclose: () => {} });
  await screen.findByText('Song 10');
  const shown = () => screen.getAllByRole('link').map((a) => a.textContent).filter((t) => SONGS.some((s) => s.name === t));
  await fireEvent.click(screen.getByRole('button', { name: 'Duration' }));
  expect(shown()).toEqual(['song 2', 'Song 10', 'Åse']);
  expect(screen.getByRole('button', { name: 'Duration' }).parentElement!.getAttribute('aria-sort')).toBe('ascending');
  await fireEvent.click(screen.getByRole('button', { name: 'Duration' }));
  expect(shown()).toEqual(['Song 10', 'Åse', 'song 2']);
  await fireEvent.click(screen.getByRole('button', { name: "The playlist's own order" }));
  expect(shown()).toEqual(['Song 10', 'song 2', 'Åse']);
});

it('each playlist keeps its own, until it is back in its own order', async () => {
  const spotify = createFakeSpotify({ start: '/accueil', playlists: [{ uri: 'spotify:playlist:p', name: 'Mood', songs: SONGS }] });
  const open = async () => {
    const { unmount } = render(AlbumDrop, { spotify, uri: 'spotify:playlist:p', onclose: () => {} });
    await screen.findByText('Song 10');
    return unmount;
  };
  let close = await open();
  await fireEvent.click(screen.getByRole('button', { name: 'Duration' }));
  close();
  close = await open();
  expect(screen.getByRole('button', { name: 'Duration' }).parentElement!.getAttribute('aria-sort')).toBe('ascending');
  expect(sortOf('spotify:playlist:q')).toBeNull();
  await fireEvent.click(screen.getByRole('button', { name: "The playlist's own order" }));
  close();
  expect(sortOf('spotify:playlist:p')).toBeNull();
});

it('forgets the oldest of very many, and what it cannot read', () => {
  for (let i = 0; i < 305; i++) keepSort(`p${i}`, { by: 'title', back: false });
  expect([sortOf('p4'), sortOf('p5')]).toEqual([null, { by: 'title', back: false }]);
  localStorage.setItem('nibify:sorts', '{"a":{"by":"colour"},"b":7}');
  expect([sortOf('a'), sortOf('b')]).toEqual([null, null]);
  localStorage.setItem('nibify:sorts', 'no');
  expect(sortOf('a')).toBeNull();
});
