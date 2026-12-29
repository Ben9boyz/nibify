// "Remove from this playlist" in Spotify's menu for a song, when this Spotify's own menu hasn't got it (src/lib/menu.ts).
import { menuReport, rightClicked, spotifyMenu, within } from '../src/lib/menu';
import { startMenus } from '../src/lib/menus';
import { fakeTrack } from '../src/spotify/fake';

const item = (text: string, more = '', keys = '') => `<li role="presentation"><button role="menuitem" ${more}><svg viewBox="0 0 24 24"></svg><span>${text}</span><kbd>${keys}</kbd></button></li>`;
const menu = (...items: string[]) => `<div id="portal"><ul role="menu">${items.join('')}</ul></div>`;
const flush = () => new Promise((r) => setTimeout(r, 0));
const texts = () => [...document.querySelectorAll('#portal [role="menuitem"]')].map((i) => i.textContent);
const song = { ...fakeTrack('Three', 'spotify:album:x'), uid: 'r3' } as any;
const list = { uri: 'spotify:playlist:p', name: 'Mood' };
let stop = () => {};
const ask = (remove?: () => void) => spotifyMenu(song.uri, new MouseEvent('contextmenu', { cancelable: true }), within(list, song, remove));

beforeEach(() => {
  document.body.innerHTML = '<div class="Root__main-view"></div><span data-nib-menu-host></span>';
  stop = startMenus();
});
afterEach(() => stop());

it('missing: it is put in as one of the menu\'s own, takes the song out and closes the menu', async () => {
  const remove = vi.fn();
  const closed = vi.fn();
  window.addEventListener('nibify:menu-close', closed, { once: true });
  ask(remove);
  document.body.insertAdjacentHTML('beforeend', menu(item('Add to playlist', 'aria-haspopup="menu"', 'P'), item('Add to queue', 'aria-label="Add to queue"', 'Q')));
  await flush();
  expect(texts()).toEqual(['Add to playlistP', 'Remove from this playlist', 'Add to queueQ']);
  const mine = document.querySelector<HTMLElement>('[data-nib-item]')!;
  expect(mine.getAttribute('aria-label')).toBeNull();
  expect(mine.querySelector('svg path')).toBeTruthy();
  mine.click();
  expect(remove).toHaveBeenCalledOnce();
  expect(closed).toHaveBeenCalledOnce();
  expect(menuReport()).toMatch(/added by nibify/);
});

it("Spotify has its own, or comes with it a moment later: there is one", async () => {
  ask(() => {});
  document.body.insertAdjacentHTML('beforeend', menu(item('Add to queue')));
  await flush();
  expect(texts()).toHaveLength(2);
  document.querySelector('#portal ul')!.insertAdjacentHTML('beforeend', item('Remove from this playlist'));
  await flush();
  expect(texts()).toEqual(['Add to queue', 'Remove from this playlist']);
  expect(document.querySelector('[data-nib-item]')).toBeNull();
});

it("not in a playlist that isn't yours, nor in the next menu that opens from elsewhere", async () => {
  ask();
  document.body.insertAdjacentHTML('beforeend', menu(item('Add to queue')));
  await flush();
  expect(texts()).toEqual(['Add to queue']);
  document.getElementById('portal')!.remove();
  ask(() => {});
  document.body.insertAdjacentHTML('beforeend', menu(item('Add to queue')));
  await flush();
  document.getElementById('portal')!.remove();
  document.body.insertAdjacentHTML('beforeend', menu(item('Sort by')));
  await flush();
  expect(texts()).toEqual(['Sort by']);
});

it('the Escape key that closes a menu left standing leaves the record open', async () => {
  const seen: boolean[] = [];
  const on = (e: KeyboardEvent) => seen.push(e.defaultPrevented);
  window.addEventListener('keydown', on);
  ask(() => {});
  document.body.insertAdjacentHTML('beforeend', menu(item('Add to queue')));
  await flush();
  document.querySelector('#portal ul')!.getClientRects = () => [{}] as any;
  document.querySelector<HTMLElement>('[data-nib-item]')!.click();
  await new Promise((r) => setTimeout(r, 90));
  window.removeEventListener('keydown', on);
  expect(seen).toEqual([true]);
});

it('"Go to album" too, under "Go to artist", like it and without its shortcut; not twice', async () => {
  const open = vi.fn();
  const right = (uri = 'spotify:album:x') => spotifyMenu(song.uri, new MouseEvent('contextmenu', { cancelable: true }), within(list, { ...song, album: { name: 'X', uri } }, undefined, open));
  right();
  document.body.insertAdjacentHTML('beforeend', menu(item('Add to queue'), '<li><button role="menuitem"><span>Go to artist</span><kbd>Alt A</kbd></button></li>', item('Share')));
  await flush();
  expect(texts()).toEqual(['Add to queue', 'Go to artistAlt A', 'Go to album', 'Share']);
  document.querySelector<HTMLElement>('[data-nib-item]')!.click();
  expect(open).toHaveBeenCalledOnce();
  for (const [uri, ...items] of [['spotify:album:x', 'Go to artist', 'Go to album'], ['', 'Go to artist'], ['spotify:album:x', 'Add to queue']] as string[][]) {
    document.getElementById('portal')!.remove();
    right(uri);
    document.body.insertAdjacentHTML('beforeend', menu(...items.map((i) => item(i))));
    await flush();
    expect(texts()).toEqual(items);
  }
});

it('the report has the last ten, a cover’s and Spotify’s own to compare with, and none whose menu never came', async () => {
  document.querySelector('.Root__main-view')!.innerHTML = '<div class="acc-page"><i></i></div><b></b>';
  for (const el of ['i', 'b']) {
    // (a real right-click: `isTrusted` can't be made in a test)
    const e = { isTrusted: true, target: document.querySelector(el) } as any;
    rightClicked(e);
    document.getElementById('portal')?.remove();
    document.body.insertAdjacentHTML('beforeend', menu(item('Share')));
    await flush();
  }
  const all = menuReport().split(' | ');
  expect(all.at(-2)).toMatch(/^a cover \d+\/(\d+|\?) ms \(heard after \d+, its empty box after \d+\)$/);
  expect(all.at(-1)).toMatch(/^Spotify's own \d+\//);
  expect(all.length).toBeLessThanOrEqual(10);
  // (a menu opened by a click is none)
  document.getElementById('portal')!.remove();
  document.body.insertAdjacentHTML('beforeend', menu(item('Sort by')));
  await flush();
  expect(menuReport().split(' | ')).toHaveLength(all.length);
});
