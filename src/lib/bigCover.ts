// A press on an open record's cover (parts/AlbumDrop.svelte) does what a press on it does on Spotify's own page: an album's
// (or someone else's playlist's) shows large, your own playlist's opens Spotify's "Edit details", name, words and picture.
//
// That window is Spotify's, and nothing says how to open it but its own buttons. So it's opened by one of them: the item in
// the playlist's own menu, which nibify opens out of sight and presses; where there's none, the cover on its own page.
import { every } from './beat';
import { timed } from './lag';
import { says } from './menu';
import { seen } from './onTop';
import { forgetRecord } from './records';
import { mount, unmount } from 'svelte';
import BigCover from '../parts/BigCover.svelte';
import type { SpotifyAdapter } from '../spotify/adapter';
import { pageOf } from './uri';

let away: (() => void) | null = null;
let shown = '(none yet)';
/** How the last cover shown large went, for the Report: whether it was seen, and what shut it. */
export const coverReport = (): string => shown;
export function showCover(url: string, name: string, from: Element): void {
  away?.();
  const host = document.createElement('div');
  // (over everything there is, Spotify's own windows too: the browser's own layer for that)
  host.className = 'nib-over-all';
  host.setAttribute('popover', 'manual');
  document.body.append(host);
  if (typeof host.showPopover === 'function') host.showPopover();
  else host.removeAttribute('popover');
  const at = performance.now();
  shown = 'opening';
  setTimeout(() => {
    if (away !== close) return;
    const { width, height } = host.querySelector('[role="dialog"]')?.getBoundingClientRect() ?? { width: 0, height: 0 };
    const over = document.elementFromPoint?.(innerWidth / 2, innerHeight / 2);
    const img = host.querySelector('img');
    shown = `open, ${Math.round(width)}×${Math.round(height)}, ${over && host.contains(over) ? 'on top' : `under ${over?.tagName.toLowerCase()}.${over?.classList[0] ?? ''}`}, its picture ${img?.naturalWidth || 'not come'}`;
  }, 700);
  const close = (by = '') => {
    if (away !== close) return;
    away = null;
    shown += `; shut after ${Math.round(performance.now() - at)} ms${by && ` by ${by}`}`;
    void unmount(app);
    host.remove();
  };
  away = close;
  const app = mount(BigCover, { target: host, props: { url, name, from: from.getBoundingClientRect(), onclose: close } });
}

const EDITS = /^(edit (playlist )?details|rediger (detaljer|opplysninger|informasjon)|redigera information|rediger oplysninger)$/i;
const QUIET = 'nib-menu-quiet';
/** a slow computer takes most of a second to draw a menu, and longer for its first */
const MENU_MS = 3000;
/** a menu that's there is filled in further for a moment (its item for your own playlists comes late) */
const FILLED_MS = 700;
const DIALOG_MS = 3000;
let how = '(not yet)';
/** How "Edit details" was opened last, for the Report. */
export const editReport = (): string => how;

const seek = async <T>(find: () => T | null | undefined, ms: number): Promise<T | null> => {
  const until = performance.now() + ms;
  for (;;) {
    const it = find();
    if (it) return it;
    if (performance.now() > until) return null;
    await new Promise((r) => setTimeout(r, 30));
  }
};
const WINDOWS = 'dialog[open], [role="dialog"], [aria-modal="true"], .main-playlistEditDetailsModal-container, .GenericModal';
/** nibify's own, and menus */
const NOT_IT = '.nib-pull, .nib-drop, [id^="nibify"], [data-tippy-root], #context-menu, [role="menu"]';
const SLEEVE = '.nib-pull, .nib-pull-dim';

/** Spotify's window is open: a sleeve that lies over it stays where it is, darkened, with an opening in it where the window
 *  stands. (Where in Spotify's page the window is, and so what could lift it over the sleeve, isn't known.) Once it's shut,
 *  `shut` is called. */
function whileOpen(dialog: Element, shut: () => void): void {
  const around = () => {
    const r = dialog.getBoundingClientRect();
    // (its own box may be as large as the window, around the one that's seen)
    if (r.width < innerWidth * 0.95) return r;
    const card = [...dialog.querySelectorAll('*')].map((e) => e.getBoundingClientRect()).find((q) => q.width > 200 && q.height > 150 && q.width < innerWidth * 0.95);
    return card ?? r;
  };
  const { left, top, width, height } = around();
  const over = document.elementFromPoint?.(left + width / 2, top + height / 2);
  const under = !!over?.closest(SLEEVE);
  const sleeves = under ? [...document.querySelectorAll<HTMLElement>(SLEEVE)] : [];
  let was = '';
  const open = () => {
    const r = around();
    const at = [r.left, r.top, r.right, r.bottom].map(Math.round).join();
    if (at === was) return;
    was = at;
    for (const s of sleeves) {
      const q = s.getBoundingClientRect();
      s.style.clipPath = opening(q, r);
    }
  };
  if (under) {
    for (const s of sleeves) s.classList.add('nib-editing');
    open();
    how += ' (it opened under the sleeve, which has an opening for it)';
  }
  const stop = every(
    timed('Edit details', () => {
      if (dialog.isConnected && seen(dialog)) return open();
      stop();
      for (const s of sleeves) {
        s.classList.remove('nib-editing');
        s.style.clipPath = '';
      }
      shut();
    }),
    150,
  );
}
/** all of `box` but where `hole` is, rounded as Spotify's windows are */
export function opening(box: { left: number; top: number; width: number; height: number }, hole: { left: number; top: number; right: number; bottom: number }): string {
  const R = 8;
  const [l, t, r, b] = [hole.left - box.left, hole.top - box.top, hole.right - box.left, hole.bottom - box.top].map(Math.round) as [number, number, number, number];
  // (wider than the box, for its shadow)
  const out = `M-90 -90H${Math.round(box.width) + 90}V${Math.round(box.height) + 90}H-90Z`;
  return `path(evenodd, "${out}M${l + R} ${t}H${r - R}Q${r} ${t} ${r} ${t + R}V${b - R}Q${r} ${b} ${r - R} ${b}H${l + R}Q${l} ${b} ${l} ${b - R}V${t + R}Q${l} ${t} ${l + R} ${t}Z")`;
}

/** Opens Spotify's own "Edit details" of a playlist of yours, called `name`. What's changed there is read again as its
 *  window goes (`nibify:edited`). False: neither way was there, and its page is open instead. */
export async function editDetails(spotify: SpotifyAdapter, uri: string, at: Element, name: string): Promise<boolean> {
  if (document.body.classList.contains(QUIET)) return true;
  const before = new Set(document.querySelectorAll(WINDOWS));
  const dialog = () => [...document.querySelectorAll(WINDOWS)].find((d) => !before.has(d) && !d.closest(NOT_IT) && seen(d));
  const edited = () => {
    forgetRecord(spotify, uri);
    for (const ms of [300, 2500]) setTimeout(() => window.dispatchEvent(new CustomEvent('nibify:edited', { detail: uri })), ms);
  };
  if (document.querySelector('[data-nib-menu-host]')) {
    document.body.classList.add(QUIET);
    try {
      const { left, top } = at.getBoundingClientRect();
      window.dispatchEvent(new CustomEvent('nibify:menu', { detail: { uri, x: Math.max(1, left), y: Math.max(1, top) } }));
      const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter((i) => i.closest('[data-tippy-root], #context-menu, [role="menu"]'));
      let there = 0;
      const item = await seek(() => {
        const all = items();
        if (all.length) there ||= performance.now();
        return all.find((i) => EDITS.test(says(i))) ?? (there && performance.now() - there > FILLED_MS ? 'none' : null);
      }, MENU_MS);
      if (item && item !== 'none') {
        item.click();
        const open = await seek(dialog, DIALOG_MS);
        if (open) {
          how = "by its menu's Edit details";
          whileOpen(open, edited);
          return true;
        }
        how = "its menu's Edit details opened nothing";
      } else how = `no Edit details in its menu (${items().length} items)`;
      window.dispatchEvent(new CustomEvent('nibify:menu-close'));
    } finally {
      document.body.classList.remove(QUIET);
    }
  } else how = 'no menu to open';
  const page = pageOf(uri);
  if (!page) return false;
  const went = spotify.location() !== page;
  if (went) spotify.navigate(page);
  // (the page that was there may be another playlist's, and stands till Spotify has this one)
  const button = await seek(() => {
    const head = document.querySelector('.Root__main-view .main-entityHeader-container') ?? document.querySelector('.Root__main-view');
    const title = head?.querySelector('h1')?.textContent?.trim();
    if (spotify.location() !== page || (title && name && title !== name.trim())) return null;
    return head?.querySelector<HTMLElement>('[data-testid="edit-image-button"], .main-entityHeader-imageContainer button');
  }, 5000);
  button?.click();
  const open = button && (await seek(dialog, DIALOG_MS));
  how += open ? '; by the cover on its page' : button ? '; its page’s cover opened nothing either' : '; no cover to press on its page';
  if (!open) return false;
  // (then back to where you were, with the record open as it was)
  whileOpen(open, () => {
    edited();
    if (went && spotify.location() === page) spotify.back();
  });
  return true;
}
