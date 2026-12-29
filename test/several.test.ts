// Several songs picked in an open record (parts/AlbumDrop.svelte): ⌘ or Ctrl, Shift, dragged and queued together.
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

const LIST = 'spotify:playlist:p';
const songs = ['One', 'Two', 'Three', 'Four', 'Five'].map((n) => fakeTrack(n, 'spotify:album:x'));
let spotify: FakeSpotify;
const row = (name: string) => screen.getByTitle(`Play from ${name}`);
const picked = () => [...document.querySelectorAll('.song[aria-pressed="true"]')].map((r) => (r as HTMLElement).title.slice(10));
const queued = () => spotify.queue().queued.map((q) => q.track.name);
const onclose = vi.fn();
beforeEach(async () => {
  onclose.mockClear();
  spotify = createFakeSpotify({ catalog: songs, playlists: [{ uri: LIST, name: 'P', songs }] } as any);
  render(AlbumDrop, { spotify, uri: LIST, onclose });
  await screen.findByTitle('Play from Five');
});

it('⌘ (or Ctrl) picks and lets go, Shift picks as far as there; none of it plays', async () => {
  const play = vi.spyOn(spotify, 'playAlbum');
  await fireEvent.click(row('Two'), { metaKey: true });
  await fireEvent.click(row('Four'), { shiftKey: true });
  expect(picked()).toEqual(['Two', 'Three', 'Four']);
  await fireEvent.click(row('Three'), { ctrlKey: true });
  expect(picked()).toEqual(['Two', 'Four']);
  // (on its name too: it doesn't open)
  await fireEvent.click(screen.getByRole('link', { name: 'Five' }), { metaKey: true });
  expect(picked()).toEqual(['Two', 'Four', 'Five']);
  expect(spotify.location()).toBe('/');
  await fireEvent.keyDown(row('One'), { key: 'Enter', metaKey: true });
  expect(picked()).toEqual(['One', 'Two', 'Four', 'Five']);
  expect(play).not.toHaveBeenCalled();
  // (pressed as always, a song plays and they're let go)
  await fireEvent.click(row('Three'));
  expect(play).toHaveBeenCalledWith(LIST, songs[2]!.uri);
  expect(picked()).toEqual([]);
});

it("they're queued together, in the record's order, whichever was picked first", async () => {
  await fireEvent.click(row('Four'), { metaKey: true });
  await fireEvent.click(row('Two'), { metaKey: true });
  await fireEvent.click(screen.getByRole('button', { name: 'Add to queue' }));
  await waitFor(() => expect(queued()).toEqual(['Two', 'Four']));
  await waitFor(() => expect(picked()).toEqual([]));
  // (a picked song's own ＋ takes them all, another's only itself)
  await fireEvent.click(row('One'), { metaKey: true });
  await fireEvent.click(row('Five'), { metaKey: true });
  await fireEvent.click(screen.getByRole('button', { name: 'Add Three to the queue' }));
  await waitFor(() => expect(queued()).toEqual(['Two', 'Four', 'Three']));
  await fireEvent.click(screen.getByRole('button', { name: 'Add Five to the queue' }));
  await waitFor(() => expect(queued()).toEqual(['Two', 'Four', 'Three', 'One', 'Five']));
});

it('dragged, one of them takes the others along; another row goes alone', async () => {
  const held: Record<string, string> = {};
  const dataTransfer = { getData: (t: string) => held[t] ?? '', setData: (t: string, v: string) => void (held[t] = v), setDragImage: vi.fn() };
  await fireEvent.click(row('Four'), { metaKey: true });
  await fireEvent.click(row('Two'), { metaKey: true });
  await fireEvent.dragStart(row('Four'), { dataTransfer });
  expect(held['text/x-spotify-tracks']!.split('\n')).toEqual([songs[1]!.uri, songs[3]!.uri]);
  expect(dataTransfer.setDragImage.mock.calls[0]![0].textContent).toBe('2 songs');
  await waitFor(() => expect(document.querySelector('.nib-many')).toBeNull());
  await fireEvent.dragStart(row('One'), { dataTransfer });
  expect(held['text/x-spotify-tracks']).toBe(songs[0]!.uri);
});

it('Esc lets go of them first, and only then is the record closed', async () => {
  await fireEvent.click(row('Two'), { metaKey: true });
  expect(await fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
  expect(picked()).toEqual([]);
  expect(await fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
});
