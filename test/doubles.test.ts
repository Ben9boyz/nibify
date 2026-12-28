import { fireEvent, render, screen } from '@testing-library/svelte';
import { doubles } from '../src/lib/doubles';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const song = (uri: string, name: string, artist = 'Sea Band') => ({ uri, name, artists: artist ? [{ name: artist }] : [] });

describe('songs a playlist has more than once', () => {
  it('finds the same song, and the same title by the same artist, each beside its copies', () => {
    const list = [song('a', 'Low Tide'), song('b', 'Northbound'), song('c', 'low tide'), song('d', 'Glass'), song('b', 'Northbound'), song('a', 'Low Tide')];
    const { songs, count } = doubles(list);
    expect(count).toBe(2);
    expect(songs.map((s) => s.uri)).toEqual(['a', 'c', 'a', 'b', 'b']);
  });

  it("isn't taken in by another artist's, a live one, or songs with no name", () => {
    expect(doubles([song('a', 'Low Tide'), song('b', 'Low Tide', 'Other'), song('c', 'Low Tide - Live'), song('d', '', ''), song('e', '', '')])).toEqual({ songs: [], count: 0 });
  });
});

it('an open playlist says so, and shows only them when pressed', async () => {
  const a = fakeTrack('Low Tide', 'spotify:album:a', 100_000);
  const b = fakeTrack('Northbound', 'spotify:album:b', 100_000);
  const uri = 'spotify:playlist:mix';
  const spotify = createFakeSpotify({ playlists: [{ uri, name: 'Mix', songs: [a, b, { ...a }] }] });
  render(AlbumDrop, { spotify, uri, onclose: () => {} });
  const button = await screen.findByRole('button', { name: '1 song more than once' });
  const names = () => [...document.querySelectorAll('.song .nm')].map((n) => n.textContent?.trim());
  expect(names()).toHaveLength(3);
  await fireEvent.click(button);
  expect(names()).toEqual(['Low Tide', 'Low Tide']);
  await fireEvent.click(button);
  expect(names()).toHaveLength(3);
});
