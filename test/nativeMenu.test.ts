import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

// The right-click on a playlist's cover on nibify's Home: Spotify's own row for it, right-clicked in its place.
const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const part = code.slice(code.indexOf('const NATIVE_MS'), code.indexOf('// nibify: a menu that throws as it draws shows nothing'));
type Ask = (uri: string, e: MouseEvent) => boolean;
// (`CSS` is that file's own styles, a string: `CSS.escape` threw on each right-click, seen by none, as the next menu opened)
const make = () => new Function('CSS', `${part}\nreturn nativeRightClick;`)('.acc {}') as Ask;

let ask: Ask;
let row: HTMLElement;
let cover: HTMLElement;
let again: number;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('CSS', { escape: (s: string) => s.replace(/:/g, '\\:') });
  document.body.innerHTML = '<div class="Root__nav-bar"><div aria-labelledby="listrow-title-spotify:playlist:a x"></div></div><div class="cover"></div>';
  row = document.querySelector('[aria-labelledby]')!;
  cover = document.querySelector('.cover')!;
  again = 0;
  ask = make();
  cover.addEventListener('contextmenu', (e) => void (ask('spotify:playlist:a', e) || again++));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});
const press = () => cover.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 30, clientY: 40, button: 2 }));

it("opens Spotify's own menu where the pointer is", () => {
  const at: number[] = [];
  row.addEventListener('contextmenu', (e) => {
    at.push(e.clientX, e.clientY);
    document.body.insertAdjacentHTML('beforeend', '<ul role="menu"></ul>');
  });
  press();
  vi.advanceTimersByTime(1000);
  expect(at).toEqual([30, 40]);
  expect(again).toBe(0);
});

it('is content with a new menu that took the place of one already open', () => {
  document.body.insertAdjacentHTML('beforeend', '<ul role="menu" id="old"></ul>');
  row.addEventListener('contextmenu', () => {
    document.querySelector('#old')!.remove();
    document.body.insertAdjacentHTML('beforeend', '<ul role="menu"></ul>');
  });
  press();
  vi.advanceTimersByTime(1000);
  expect(again).toBe(0);
});

it('gives way to the next menu when none came, and is not tried again', () => {
  const tried = vi.fn();
  row.addEventListener('contextmenu', tried);
  press();
  expect(again).toBe(0);
  vi.advanceTimersByTime(1000);
  expect(again).toBe(1);
  press();
  expect(again).toBe(2);
  expect(tried).toHaveBeenCalledTimes(1);
});

it('opens nothing more once it was closed or another thing pressed', () => {
  press();
  window.dispatchEvent(new Event('pointerdown'));
  vi.advanceTimersByTime(1000);
  expect(again).toBe(0);
});

it('leaves a playlist that has no row to the next menu', () => {
  row.remove();
  press();
  expect(again).toBe(1);
});
