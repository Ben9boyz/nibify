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
