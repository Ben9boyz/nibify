// Several songs picked in an open record (parts/AlbumDrop.svelte): ⌘ or Ctrl, Shift, dragged and queued together.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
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

it('⌘A picks them all, once one is picked; before that, and in a field, it does as always', async () => {
  expect(await fireEvent.keyDown(document.body, { key: 'a', metaKey: true })).toBe(true);
  expect(picked()).toEqual([]);
  await fireEvent.click(row('Two'), { metaKey: true });
  expect(await fireEvent.keyDown(document.body, { key: 'a', metaKey: true })).toBe(false);
  expect(picked()).toHaveLength(5);
});

it('Esc lets go of them first, and only then is the record closed', async () => {
  await fireEvent.click(row('Two'), { metaKey: true });
  expect(await fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
  expect(picked()).toEqual([]);
  expect(await fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
});

it('put in a playlist of yours, found by typing: those it has already are left out, and Undo is there', async () => {
  const mine = Array.from({ length: 12 }, (_, i) => ({ uri: `spotify:playlist:m${i}`, name: i === 7 ? 'Åse’s mix' : `Mine ${i}`, songs: i === 7 ? [songs[1]!] : [] }));
  cleanup();
  spotify = createFakeSpotify({ catalog: songs, playlists: [{ uri: LIST, name: 'P', songs }, ...mine] } as any);
  render(AlbumDrop, { spotify, uri: LIST, onclose });
  await screen.findByTitle('Play from Five');
  await fireEvent.click(row('Two'), { metaKey: true });
  await fireEvent.click(row('Four'), { metaKey: true });
  // (right-clicked, one of several offers it for them all)
  await fireEvent.contextMenu(row('Four'));
  const field = await screen.findByRole('textbox', { name: 'Find one, or name a new one' });
  // (not the one they're in)
  expect(screen.queryByRole('menuitem', { name: 'P' })).toBeNull();
  await fireEvent.input(field, { target: { value: 'ase' } });
  expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Åse’s mix', 'New playlist “ase”']);
  // (called just that: no second one)
  await fireEvent.input(field, { target: { value: 'åses mix' } });
  expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Åse’s mix']);
  const add = vi.spyOn(spotify, 'addToPlaylist');
  await fireEvent.keyDown(field, { key: 'Enter' });
  await waitFor(() => expect(add).toHaveBeenCalledWith('spotify:playlist:m7', [songs[3]!.uri]));
  await waitFor(() => expect(document.querySelector('.nib-undo')?.textContent).toContain('Added 1 song to Åse’s mix'));
  expect(picked()).toEqual([]);
  // (the next time, the one used last is first)
  await fireEvent.click(row('One'), { metaKey: true });
  await fireEvent.click(screen.getByRole('button', { name: 'Add to playlist…' }));
  await screen.findByRole('textbox', { name: 'Find one, or name a new one' });
  expect(screen.getAllByRole('menuitem')[0]!.textContent).toBe('Åse’s mix');
  // (Esc takes the list away, then lets go of the songs)
  await fireEvent.keyDown(screen.getByRole('textbox', { name: 'Find one, or name a new one' }), { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(picked()).toEqual(['One']);
});

it('put in a new playlist, named where you look for one', async () => {
  await fireEvent.click(row('Four'), { metaKey: true });
  await fireEvent.click(row('Two'), { metaKey: true });
  await fireEvent.click(screen.getByRole('button', { name: 'Add to playlist…' }));
  const field = await screen.findByRole('textbox', { name: 'Find one, or name a new one' });
  await fireEvent.input(field, { target: { value: ' Late walks ' } });
  await fireEvent.keyDown(field, { key: 'Enter' });
  await waitFor(() => expect(document.querySelector('.nib-undo')?.textContent).toContain('Made Late walks, with 2 songs'));
  const made = (await spotify.playlists()).find((p) => p.name === 'Late walks')!;
  expect((await spotify.playlist(made.uri)).songs.map((t) => t.name)).toEqual(['Two', 'Four']);
  expect(picked()).toEqual([]);
  // (Spotify refuses: said, and they're still picked)
  vi.spyOn(spotify, 'makePlaylist').mockRejectedValue(new Error('no'));
  await fireEvent.click(row('One'), { metaKey: true });
  await fireEvent.click(screen.getByRole('button', { name: 'Add to playlist…' }));
  const again = await screen.findByRole('textbox', { name: 'Find one, or name a new one' });
  await fireEvent.input(again, { target: { value: 'Other' } });
  await fireEvent.keyDown(again, { key: 'Enter' });
  await waitFor(() => expect(document.querySelector('.nib-undo')?.textContent).toContain("Couldn't make Other"));
  expect(picked()).toEqual(['One']);
});

it('they stay picked as the playlist changes under them: a song more, one of them gone, the same one twice', async () => {
  cleanup();
  const twice = [songs[0]!, songs[1]!, songs[0]!, songs[2]!];
  spotify = createFakeSpotify({ catalog: songs, playlists: [{ uri: LIST, name: 'P', songs: twice }] } as any);
  render(AlbumDrop, { spotify, uri: LIST, onclose });
  await screen.findByTitle('Play from Three');
  await fireEvent.click(screen.getAllByTitle('Play from One')[1]!, { metaKey: true });
  await fireEvent.click(row('Two'), { metaKey: true });
  await fireEvent.click(row('Three'), { metaKey: true });
  // (added from the phone)
  await spotify.addToPlaylist(LIST, [songs[4]!.uri]);
  await screen.findByTitle('Play from Five');
  expect(picked()).toEqual(['Two', 'One', 'Three']);
  expect(screen.getByRole('toolbar').textContent).toContain('3 songs');
  // (on from the same one: Shift goes from the last picked)
  await fireEvent.click(row('Five'), { shiftKey: true });
  expect(picked()).toEqual(['Two', 'One', 'Three', 'Five']);
  // (one of them taken out)
  await spotify.takeBack(LIST, [songs[2]!.uri], 3);
  await waitFor(() => expect(screen.queryByTitle('Play from Three')).toBeNull());
  expect(picked()).toEqual(['Two', 'One', 'Five']);
});

it('Shift nearer again lets go of what lies past it, and keeps those picked before', async () => {
  await fireEvent.click(row('One'), { metaKey: true });
  await fireEvent.click(row('Three'), { metaKey: true });
  await fireEvent.click(row('Five'), { shiftKey: true });
  expect(picked()).toEqual(['One', 'Three', 'Four', 'Five']);
  await fireEvent.click(row('Four'), { shiftKey: true });
  expect(picked()).toEqual(['One', 'Three', 'Four']);
  // (and to the other side of where it began)
  await fireEvent.click(row('Two'), { shiftKey: true });
  expect(picked()).toEqual(['One', 'Two', 'Three']);
});

it('Shift and the arrows pick from the song you are on, further and back', async () => {
  row('Two').focus();
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key, shiftKey: true });
  await press('ArrowDown');
  expect(picked()).toEqual(['Two', 'Three']);
  expect(document.activeElement).toBe(row('Three'));
  await press('ArrowDown');
  expect(picked()).toEqual(['Two', 'Three', 'Four']);
  await press('ArrowUp');
  expect(picked()).toEqual(['Two', 'Three']);
  await press('ArrowUp');
  await press('ArrowUp');
  expect(picked()).toEqual(['One', 'Two']);
  // (no further than the first)
  await press('ArrowUp');
  expect(picked()).toEqual(['One', 'Two']);
  expect(document.activeElement).toBe(row('One'));
});
