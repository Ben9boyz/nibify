// Songs taken out of a playlist (src/lib/outOfPlaylist.ts): by Spotify's own menu, told which playlist (lib/menu.ts), by
// Delete, several at once, and back where they were.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { readFileSync } from 'node:fs';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { placesOf } from '../src/lib/outOfPlaylist';
import { startUndo } from '../src/lib/undo';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';
import { createSpicetifyAdapter } from '../src/spotify/spicetify';

const LIST = 'spotify:playlist:p';
const songs = ['One', 'Two', 'Three', 'Four', 'Five'].map((n) => fakeTrack(n, 'spotify:album:x'));
let spotify: FakeSpotify;
let stop = () => {};
let asked: any[] = [];
const hear = (e: Event) => asked.push((e as CustomEvent).detail);
const row = (name: string) => screen.getByTitle(`Play from ${name}`);
const shown = () => [...document.querySelectorAll('.rows .song')].map((r) => (r as HTMLElement).title.slice(10));
const kept = async () => (await spotify.playlist(LIST)).songs.map((s) => s.name);

async function open(list = songs) {
  asked = [];
  spotify = createFakeSpotify({ catalog: songs, playlists: [{ uri: LIST, name: 'Mood', songs: list }] } as any);
  stop = startUndo(spotify);
  document.body.insertAdjacentHTML('beforeend', '<span data-nib-menu-host></span>');
  window.addEventListener('nibify:menu', hear);
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  await screen.findByTitle('Play from Five');
}
afterEach(() => {
  stop();
  cleanup();
  window.removeEventListener('nibify:menu', hear);
  document.body.innerHTML = '';
});

it("Spotify's own menu is told which playlist and row, and its Remove takes the song out; Undo puts it back there", async () => {
  await open();
  await fireEvent.contextMenu(row('Three'));
  expect(asked[0]).toMatchObject({ uri: songs[2]!.uri, song: { contextUri: LIST, contextName: 'Mood', uid: 'row2', canBeRemovedFromPlaylist: true } });
  asked[0].song.removePlaylistItems('whatever', ['Spotify', 'hands over']);
  asked[0].song.removePlaylistItems();
  await waitFor(() => expect(shown()).toEqual(['One', 'Two', 'Four', 'Five']));
  await screen.findByText('Removed Three from Mood');
  expect(await kept()).toEqual(['One', 'Two', 'Four', 'Five']);
  await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(shown()).toEqual(['One', 'Two', 'Three', 'Four', 'Five']));
  expect(await kept()).toEqual(['One', 'Two', 'Three', 'Four', 'Five']);
});

it('the same song twice: only the one pressed goes', async () => {
  await open([songs[0]!, songs[1]!, songs[0]!, songs[4]!]);
  (document.querySelectorAll('.rows .song')[2] as HTMLElement).focus();
  await fireEvent.keyDown(document.activeElement!, { key: 'Delete' });
  await waitFor(() => expect(shown()).toEqual(['One', 'Two', 'Five']));
});

it('several picked go together, and come back each where it was', async () => {
  await open();
  await fireEvent.click(row('One'), { metaKey: true });
  await fireEvent.click(row('Three'), { metaKey: true });
  await fireEvent.click(row('Four'), { metaKey: true });
  await fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  await waitFor(() => expect(shown()).toEqual(['Two', 'Five']));
  expect(screen.queryByRole('toolbar')).toBeNull();
  await fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(shown()).toEqual(['One', 'Two', 'Three', 'Four', 'Five']));
});

it('refused: it stays, and says so', async () => {
  await open();
  vi.spyOn(spotify, 'removeFromPlaylist').mockRejectedValue(new Error('no'));
  await fireEvent.keyDown(row('Two'), { key: 'Backspace' });
  await screen.findByText("Couldn't remove Two from Mood");
  expect(shown()).toEqual(['One', 'Two', 'Three', 'Four', 'Five']);
});

it("someone else's playlist: no Remove, by any way", async () => {
  await open();
  cleanup();
  const theirs = await spotify.playlist(LIST);
  vi.spyOn(spotify, 'playlist').mockResolvedValue({ ...theirs, uri: 'spotify:playlist:q', editable: false });
  const out = vi.spyOn(spotify, 'removeFromPlaylist');
  render(AlbumDrop, { spotify, uri: 'spotify:playlist:q', onclose: () => {} });
  await screen.findByTitle('Play from Five');
  await fireEvent.contextMenu(row('Two'));
  expect(asked.at(-1).song.canBeRemovedFromPlaylist).toBe(false);
  expect(asked.at(-1).song.removePlaylistItems).toBeUndefined();
  await fireEvent.keyDown(row('Two'), { key: 'Delete' });
  await fireEvent.click(row('Two'), { metaKey: true });
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  expect(out).not.toHaveBeenCalled();
});

it('where they stood: each run, and the song before it', async () => {
  await open();
  const all = (await spotify.playlist(LIST)).songs;
  expect(placesOf(all, new Set([all[0]!, all[2]!, all[3]!]))).toEqual([
    { uris: [songs[0]!.uri], after: null },
    { uris: [songs[2]!.uri, songs[3]!.uri], after: { uri: songs[1]!.uri, uid: 'row1' } },
  ]);
});

describe("in Spotify's own", () => {
  const start = (meta: any) => {
    const items = ['a', 'b', 'a'].map((x, i) => ({ uri: `spotify:track:${x}`, uid: `u${i}`, name: x }));
    const api = { getContents: vi.fn(async () => ({ items, totalLength: 3 })), getMetadata: async () => meta, remove: vi.fn(async () => {}), add: vi.fn(async (..._: any[]) => {}) };
    const RootlistAPI = { getContents: vi.fn(async () => ({ items: [{ type: 'folder', items: [{ type: 'playlist', uri: LIST, canAdd: true }] }] })) };
    (globalThis as any).Spicetify = { Platform: { PlaylistAPI: api, RootlistAPI } };
    return { api, RootlistAPI, s: createSpicetifyAdapter() };
  };
  afterEach(() => void delete (globalThis as any).Spicetify);

  it('the row itself is taken out; one it cannot tell is refused', async () => {
    const { api, RootlistAPI, s } = start({ name: 'M', isOwnedBySelf: true });
    const list = await s.playlist(LIST);
    expect(list.editable).toBe(true);
    expect(RootlistAPI.getContents).not.toHaveBeenCalled();
    await s.removeFromPlaylist(LIST, [list.songs[2]!]);
    expect(api.remove).toHaveBeenCalledWith(LIST, [{ uri: 'spotify:track:a', uid: 'u2' }]);
    await expect(s.removeFromPlaylist(LIST, [{ uri: 'spotify:track:a' }])).rejects.toThrow();
    expect(api.remove).toHaveBeenCalledTimes(1);
  });
  it('whose it is: from the playlist, or else from the library', async () => {
    expect((await start({ name: 'M', isOwnedBySelf: false }).s.playlist(LIST)).editable).toBe(false);
    expect((await start({ name: 'M' }).s.playlist(LIST)).editable).toBe(true);
  });
  it('put back after its neighbour, or at the end when that is refused', async () => {
    const { api, s } = start({});
    await s.putBack(LIST, [{ uris: ['x'], after: null }, { uris: ['y'], after: { uri: 'spotify:track:b', uid: 'u1' } }]);
    expect(api.add.mock.calls.map((c) => c[2])).toEqual([{ before: 'start' }, { after: { uri: 'spotify:track:b', uid: 'u1' } }]);
    api.add.mockRejectedValueOnce(new Error('no'));
    await s.putBack(LIST, [{ uris: ['z'], after: { uri: 'q', uid: 'gone' } }]);
    expect(api.add.mock.calls.at(-1)![2]).toEqual({ after: 'end' });
  });
});

it("the 2D view opens Spotify's song menu with all of it", () => {
  const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
  const body = code.slice(code.indexOf('function ItemMenu('), code.indexOf('// nibify: Spotify\'s own row for `uri`'));
  const TrackMenu = () => null;
  const h = (type: any, props: any, ...children: any[]) => ({ type, props, children });
  const menu = (badMenus: Set<string>) =>
    new Function('h', 'Spicetify', 'badMenus', 'window', 'MenuGuard', 'FALLBACK_MENUS', `${body}; return ItemMenu`)(h, { ReactComponent: { TrackMenu } }, badMenus, {}, 'guard', { track: 'TrackMenu' });
  const extra = { contextUri: LIST, uid: 'u1', canBeRemovedFromPlaylist: true, removePlaylistItems: () => {} };
  const made = menu(new Set())({ type: 'track', uri: 'spotify:track:a', extra });
  expect(made.children[0].type).toBe(TrackMenu);
  expect(made.children[0].props).toEqual({ uri: 'spotify:track:a', ...extra });
  // (it couldn't draw: the plain one)
  expect(menu(new Set(['song']))({ type: 'track', uri: 'spotify:track:a', extra }).props).toEqual({ uri: 'spotify:track:a' });
});

it("a row's cover is Spotify's smallest; one that won't load is the whole picture", async () => {
  const whole = `https://i.scdn.co/image/ab67616d0000b273${'a'.repeat(24)}`;
  await open(songs.map((s) => ({ ...s, coverUrl: whole })));
  const img = document.querySelector<HTMLImageElement>('.rows .cover')!;
  expect(img.src).toBe(whole.replace('b273', '4851'));
  await fireEvent.error(img);
  expect(img.src).toBe(whole);
});
