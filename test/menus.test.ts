// Spotify's drop-downs in the room's colours, or the open page's own (src/lib/menus.ts): caught as they open.
import { dressMenu, startMenus } from '../src/lib/menus';
import { paintOwn } from '../src/lib/room.svelte';

const MENU = '<div class="tippy" id="portal"><ul role="menu" style="background-color: rgb(40, 40, 40)"><li><button role="menuitem" style="color: rgb(255, 255, 255)">Add to queue</button></li></ul></div>';
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("Spotify's drop-downs", () => {
  let stop = () => {};
  beforeEach(() => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"></div></div>';
    delete document.documentElement.dataset.ground;
  });
  afterEach(() => stop());

  it('take the room as they open, and Spotify\'s own grey inside gives way', async () => {
    stop = startMenus();
    document.body.insertAdjacentHTML('beforeend', MENU);
    await flush();
    const box = document.getElementById('portal')!;
    expect(box.classList.contains('nib-menu')).toBe(true);
    expect(box.dataset.nibMenu).toBe('dark');
    expect(box.querySelector('ul')!.classList.contains('nib-wash')).toBe(true);
    // (white on the dark room reads already)
    expect(box.querySelector('.nib-ink')).toBeNull();
  });

  it("Spotify's row of filters in its library is a list box too, and no drop-down", async () => {
    stop = startMenus();
    document.body.insertAdjacentHTML('beforeend', '<nav class="Root__nav-bar"><div id="chips"><div role="listbox"><button role="option">Albums</button></div></div></nav>');
    await flush();
    expect(document.querySelector('.nib-menu')).toBeNull();
  });

  it("a sub-menu opened to the side keeps its background (only its text showed: the owner's ask)", async () => {
    stop = startMenus();
    document.body.insertAdjacentHTML('beforeend', MENU);
    await flush();
    const box = document.getElementById('portal')!;
    const rect = (left: number, width: number) => ({ left, right: left + width, top: 100, bottom: 300, width, height: 200, x: left, y: 100, toJSON() {} }) as DOMRect;
    box.getBoundingClientRect = () => rect(100, 240);
    box.querySelector('ul')!.insertAdjacentHTML('beforeend', '<li><ul role="menu" class="sub" style="background-color: rgb(40, 40, 40)"><li><button role="menuitem">My playlist</button></li></ul></li>');
    box.querySelector<HTMLElement>('.sub')!.getBoundingClientRect = () => rect(340, 240);
    await flush();
    expect(box.querySelector('.sub')!.classList.contains('nib-wash')).toBe(false);
  });

  it('in a light room, their white text takes the ink', async () => {
    document.documentElement.dataset.ground = 'light';
    stop = startMenus();
    document.body.insertAdjacentHTML('beforeend', MENU);
    await flush();
    expect(document.getElementById('portal')!.dataset.nibMenu).toBe('light');
    expect(document.querySelector('[role="menuitem"]')!.classList.contains('nib-ink')).toBe(true);
  });

  it("take the open page's own room when it has one", () => {
    paintOwn(document.querySelector<HTMLElement>('.main-view-container')!, { scheme: 'light', vars: { '--nib-panel': '#f0e8d8', '--nib-ink': '#221100' } });
    document.body.insertAdjacentHTML('beforeend', MENU);
    dressMenu(document.querySelector('[role="menu"]')!);
    const box = document.getElementById('portal')!;
    expect(box.style.getPropertyValue('--nib-panel')).toBe('#f0e8d8');
    expect(box.dataset.nibMenu).toBe('light');
  });

  it("opened from the library on the left, take the room's colours, not the open page's (Report 8: the sort menu)", async () => {
    document.documentElement.dataset.ground = 'light';
    paintOwn(document.querySelector<HTMLElement>('.main-view-container')!, { scheme: 'dark', vars: { '--nib-panel': '#3a2a1a' } });
    document.body.insertAdjacentHTML('afterbegin', '<nav class="Root__nav-bar"><button class="sort" aria-label="Recents">⇅</button></nav>');
    stop = startMenus();
    const sort = document.querySelector<HTMLElement>('button.sort')!;
    sort.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    sort.focus();
    document.body.insertAdjacentHTML('beforeend', MENU);
    await flush();
    const box = document.getElementById('portal')!;
    expect(box.dataset.nibMenu).toBe('light');
    expect(box.style.getPropertyValue('--nib-panel')).toBe('');
    // (one opened from the page after, though the sort button keeps the focus, is the page's again)
    box.remove();
    const row = document.querySelector('.main-view-container')!;
    row.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.body.insertAdjacentHTML('beforeend', MENU);
    await flush();
    expect(document.getElementById('portal')!.style.getPropertyValue('--nib-panel')).toBe('#3a2a1a');
    delete document.documentElement.dataset.ground;
  });

  it("are dressed again as Spotify fills them in; nibify's own menus and Spotify's page lists are left alone", async () => {
    stop = startMenus();
    document.documentElement.dataset.ground = 'light';
    document.body.insertAdjacentHTML('beforeend', '<div id="portal"><ul role="menu"></ul></div><div id="nibify-sidebar"><div role="menu"></div></div>');
    document.querySelector('.main-view-container')!.innerHTML = '<div role="listbox"></div>';
    await flush();
    expect(document.querySelector('#nibify-sidebar .nib-menu, .main-view-container .nib-menu')).toBeNull();
    document.querySelector('#portal ul')!.insertAdjacentHTML('beforeend', '<li><button role="menuitem" style="color: rgb(255, 255, 255)">Custom order</button></li>');
    await flush();
    expect(document.querySelector('[role="menuitem"]')!.classList.contains('nib-ink')).toBe(true);
    delete document.documentElement.dataset.ground;
  });
});

it('marks the row or cover right-clicked as the button goes down, until the next press, Escape or leaving the window', () => {
  document.body.innerHTML = '<div class="nib-drop"><div class="song" id="a"><b></b></div><div class="song" id="b"></div></div><div class="acc-page"><div class="acc-tile" id="c"><img></div></div><p></p>';
  const stop = startMenus();
  const marked = () => [...document.querySelectorAll('[data-nib-asked]')].map((e) => e.id).join();
  const press = (el: string, button: number) => document.querySelector(el)!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button }));
  press('#a b', 2);
  expect(marked()).toBe('a');
  press('#c img', 2);
  expect(marked()).toBe('c');
  // (Spotify's own row right-clicked for it)
  document.querySelector('p')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  expect(marked()).toBe('c');
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(marked()).toBe('');
  press('#b', 2);
  press('p', 0);
  expect(marked()).toBe('');
  press('#b', 0);
  expect(marked()).toBe('');
  press('#b', 2);
  window.dispatchEvent(new Event('blur'));
  expect(marked()).toBe('');
  stop();
});
