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
    { songs: [{ uri: songs[0]!.uri, uid: 'row0' }], after: null },
    { songs: [{ uri: songs[2]!.uri, uid: 'row2' }, { uri: songs[3]!.uri, uid: 'row3' }], after: { uri: songs[1]!.uri, uid: 'row1' } },
  ]);
});

describe("in Spotify's own", () => {
  const start = (meta: any) => {
    const items = ['a', 'b', 'a'].map((x, i) => ({ uri: `spotify:track:${x}`, uid: `u${i}`, name: x }));
    const api = { getContents: vi.fn(async () => ({ items, totalLength: 3 })), getMetadata: async () => meta, remove: vi.fn(async () => {}), move: vi.fn(async () => {}), add: vi.fn(async (..._: any[]) => {}) };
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
    // (the library lists it as yours: it is, whatever the playlist says of itself)
    expect((await start({ name: 'M', isOwnedBySelf: false }).s.playlist(LIST)).editable).toBe(true);
    const others = start({ name: 'M', isOwnedBySelf: false });
    others.RootlistAPI.getContents.mockResolvedValue({ items: [{ type: 'playlist', uri: LIST, isOwnedBySelf: false }] } as any);
    expect((await others.s.playlist(LIST)).editable).toBe(false);
    expect((await start({ name: 'M' }).s.playlist(LIST)).editable).toBe(true);
  });
  it('yours says so, for its name and picture; one shared with you does not', async () => {
    expect((await start({ name: 'M', isOwnedBySelf: true }).s.playlist(LIST)).own).toBe(true);
    // (it only says songs may be put in it: the library knows the rest)
    const says = { name: 'M', permissions: { canEditItems: true } };
    const mine = start(says);
    mine.RootlistAPI.getContents.mockResolvedValue({ items: [{ type: 'playlist', uri: LIST, isOwnedBySelf: true }] } as any);
    expect(await mine.s.playlist(LIST)).toMatchObject({ own: true, editable: true });
    expect(await start(says).s.playlist(LIST)).toMatchObject({ own: false, editable: true });
  });
  it('the library is asked whose they are once for all the playlists opened within a minute', async () => {
    const { RootlistAPI, s } = start({ name: 'M', isOwnedBySelf: false });
    for (const uri of [LIST, 'spotify:playlist:other', LIST]) await s.playlist(uri);
    expect(RootlistAPI.getContents).toHaveBeenCalledTimes(1);
    expect((await s.playlist(LIST)).editable).toBe(true);
    expect((await s.playlist('spotify:playlist:other')).editable).toBe(false);
    const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    await s.playlist(LIST);
    expect(RootlistAPI.getContents).toHaveBeenCalledTimes(2);
    later.mockRestore();
  });
  it('moved after another, or to the top; never a row it cannot tell', async () => {
    const { api, s } = start({});
    const [a, b] = [{ uri: 'spotify:track:a', uid: 'u0' }, { uri: 'spotify:track:b', uid: 'u1' }];
    await s.moveInPlaylist(LIST, [a], b);
    await s.moveInPlaylist(LIST, [b], null);
    expect(api.move.mock.calls).toEqual([[LIST, [a], { after: b }], [LIST, [b], { before: 'start' }]]);
    await expect(s.moveInPlaylist(LIST, [a], { uri: b.uri })).rejects.toThrow();
  });
  it('put back after its neighbour, or at the end when that is refused', async () => {
    const { api, s } = start({});
    await s.putBack(LIST, [{ songs: [{ uri: 'x' }], after: null }, { songs: [{ uri: 'y' }], after: { uri: 'spotify:track:b', uid: 'u1' } }]);
    expect(api.add.mock.calls.map((c) => c[2])).toEqual([{ before: 'start' }, { after: { uri: 'spotify:track:b', uid: 'u1' } }]);
    api.add.mockRejectedValueOnce(new Error('no'));
    await s.putBack(LIST, [{ songs: [{ uri: 'z' }], after: { uri: 'q', uid: 'gone' } }]);
    expect(api.add.mock.calls.at(-1)![2]).toEqual({ after: 'end' });
  });
});

it("the 2D view opens Spotify's song menu with all of it", () => {
  const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
  const body = code.slice(code.indexOf('function ItemMenu('), code.indexOf('// nibify: Spotify\'s own row for `uri`'));
  const TrackMenu = () => null;
  const h = (type: any, props: any, ...children: any[]) => ({ type, props, children });
  const menu = (badMenus: Set<string>) =>
    new Function('h', 'Spicetify', 'badMenus', 'window', 'MenuGuard', 'FALLBACK_MENUS', 'useRef', `${body}; return ItemMenu`)(h, { ReactComponent: { TrackMenu } }, badMenus, {}, 'guard', { track: 'TrackMenu' }, (current: unknown) => ({ current }));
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

// ── moved to another place in it ──
const dragTo = async (name: string, y: number) => {
  const dataTransfer = { types: [], effectAllowed: 'copyMove', dropEffect: '', setData() {}, getData: () => '', setDragImage() {} };
  await fireEvent.dragStart(row(name), { dataTransfer });
  const list = document.querySelector('.songs')!;
  const go = async (type: string) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(e, { dataTransfer, clientY: y });
    await fireEvent(list, e);
    return e.defaultPrevented;
  };
  const over = await go('dragover');
  const line = document.querySelector<HTMLElement>('.here')?.style.top;
  await go('drop');
  await fireEvent.dragEnd(row(name), { dataTransfer });
  return { over, line };
};

it('dragged down the list it goes there, a line says where, and Undo moves it back', async () => {
  await open();
  expect(await dragTo('Two', 4 * 56 - 5)).toEqual({ over: true, line: `${4 * 56}px` });
  expect(shown()).toEqual(['One', 'Three', 'Four', 'Two', 'Five']);
  await screen.findByText('Moved Two to after Four');
  expect(await kept()).toEqual(['One', 'Three', 'Four', 'Two', 'Five']);
  await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(shown()).toEqual(['One', 'Two', 'Three', 'Four', 'Five']));
});

it('the list scrolled under a still hand: the row that comes under it takes the drop too, and the line keeps up', async () => {
  await open();
  const dataTransfer = { types: [], effectAllowed: 'copyMove', dropEffect: '', setData() {}, getData: () => '', setDragImage() {} };
  await fireEvent.dragStart(row('One'), { dataTransfer });
  const enter = Object.assign(new Event('dragenter', { bubbles: true, cancelable: true }), { dataTransfer, clientY: 2 * 56 });
  await fireEvent(row('Three'), enter);
  expect(enter.defaultPrevented).toBe(true);
  expect(document.querySelector<HTMLElement>('.here')!.style.top).toBe(`${2 * 56}px`);
  document.querySelector('.rows')!.getBoundingClientRect = () => ({ top: -112 }) as DOMRect;
  await fireEvent.scroll(document.querySelector('.songs')!);
  expect(document.querySelector<HTMLElement>('.here')!.style.top).toBe(`${4 * 56}px`);
});

it('let go where it was, nothing is moved', async () => {
  await open();
  const move = vi.spyOn(spotify, 'moveInPlaylist');
  expect((await dragTo('Two', 60)).line).toBeUndefined();
  expect((await dragTo('Two', 110)).line).toBeUndefined();
  expect(move).not.toHaveBeenCalled();
});

it('several picked move together, to the top too, and stay picked; back each where it was', async () => {
  await open();
  await fireEvent.click(row('Three'), { metaKey: true });
  await fireEvent.click(row('Five'), { metaKey: true });
  await dragTo('Five', 0);
  expect(shown()).toEqual(['Three', 'Five', 'One', 'Two', 'Four']);
  expect(screen.getByRole('toolbar').textContent).toContain('2 songs');
  await fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(shown()).toEqual(['One', 'Two', 'Three', 'Four', 'Five']));
});

it('Alt and the arrows move the song you are on, and you go with it; not past the ends', async () => {
  await open();
  row('Two').focus();
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) {
    await fireEvent.keyDown(document.activeElement!, { key, altKey: true });
    await waitFor(() => expect((document.activeElement as HTMLElement).title).toBe('Play from Two'));
  }
  await waitFor(async () => expect(await kept()).toEqual(['One', 'Three', 'Two', 'Four', 'Five']));
  row('One').focus();
  await fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp', altKey: true });
  row('Five').focus();
  await fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown', altKey: true });
  expect(shown()).toEqual(['One', 'Three', 'Two', 'Four', 'Five']);
});

it('sorted by a column there is no place to drop on; refused, it goes back', async () => {
  await open();
  vi.spyOn(spotify, 'moveInPlaylist').mockRejectedValue(new Error('no'));
  await dragTo('One', 5 * 56);
  await screen.findByText("Couldn't move One");
  await waitFor(() => expect(shown()).toEqual(['One', 'Two', 'Three', 'Four', 'Five']));
  await fireEvent.click(screen.getByRole('button', { name: /Title/ }));
  expect((await dragTo('One', 5 * 56)).over).toBe(false);
});

it('its album from the menu: the page opens and the record closes, as by its name', async () => {
  const onclose = vi.fn();
  await open();
  cleanup();
  render(AlbumDrop, { spotify, uri: LIST, onclose });
  await screen.findByTitle('Play from Five');
  await fireEvent.contextMenu(row('Three'));
  asked[0].song.openAlbum();
  expect(spotify.location()).toBe('/album/x');
  expect(onclose).toHaveBeenCalledWith(true);
});
