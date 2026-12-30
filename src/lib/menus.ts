// Spotify's drop-downs (its right-click menus, the sort menu with "Custom order", and the like) in the room's colours,
// or, while a page in its own cover's room is open, in that page's. They're portals at the end of <body>, so they
// inherit neither: each is caught as it opens (in the same moment, before it's drawn, so it never shows in Spotify's
// colours first), its box marked `nib-menu` with the tokens put on it, and Spotify's own colours inside it dealt with
// as on its pages (legible.ts). Found by what they are (a menu or a list box, and the box round it), not by class names.
import { currentPage, makeLegible, pageIsLight } from './legible';
import { timed } from './lag';
import { fillIn, markRow, rightClicked } from './menu';

const MENUS = '[role="menu"], [role="listbox"]';
/** the box round a menu is no more than this much bigger than the menu, on any side */
const SNUG = 24;

/** Spotify's library on the left (#15), which lies on the room, not on the open page */
const LIBRARY = '.Root__nav-bar, #Desktop_LeftSidebar_Id';
/** nibify's own menus, and Spotify's lists in its pages and its library, which aren't drop-downs (its library's row of filters
 *  is a list box, and stood in a menu's box: the owner's picture) */
const isOurs = (el: Element) => !!el.closest(`[id^="nibify-"], .acc-page, .Root__main-view, .Root__right-sidebar, ${LIBRARY}`);

/** The box a drop-down's menu sits in: its outermost ancestor that is still snug round it (the portal's own box, with
 *  Spotify's background and shadow), never <body> or Spotify's app. */
export function menuBox(menu: Element): HTMLElement {
  const r = menu.getBoundingClientRect();
  let box = menu as HTMLElement;
  for (let up = menu.parentElement; up && up !== document.body && !up.matches('#main, .Root'); up = up.parentElement) {
    const u = up.getBoundingClientRect();
    if (Math.abs(u.left - r.left) > SNUG || Math.abs(u.top - r.top) > SNUG || Math.abs(u.right - r.right) > SNUG || Math.abs(u.bottom - r.bottom) > SNUG) break;
    box = up;
  }
  return box;
}

/** what was last pressed (a click or a right-click), since a drop-down opens from it */
let pressed: Element | null = null;
const fromLibrary = () => !!(pressed ?? document.activeElement)?.closest?.(LIBRARY);

/** The colours a drop-down takes now: the open page's own room (its tokens, as pageRoom.ts put them on it), or the
 *  room's (inherited from the window: nothing to copy), as for one opened from the library (Report 8: its sort menu
 *  took a dark album's colours in a light room) */
function roomNow(): { vars: [string, string][]; light: boolean } {
  const page = fromLibrary() ? null : currentPage();
  const light = page ? pageIsLight(page) : document.documentElement.dataset.ground === 'light';
  const vars: [string, string][] = [];
  if (page?.dataset.nibPage) for (const k of page.style) if (k.startsWith('--nib-')) vars.push([k, page.style.getPropertyValue(k)]);
  return { vars, light };
}

/** Dresses one drop-down (again, as Spotify fills it in). */
export function dressMenu(menu: Element): void {
  fillIn(menu);
  const box = menuBox(menu);
  const { vars, light } = roomNow();
  if (!box.classList.contains('nib-menu')) {
    for (const [k, v] of vars) box.style.setProperty(k, v);
    box.dataset.nibMenu = light ? 'light' : 'dark';
    box.classList.add('nib-menu');
  }
  makeLegible(box, { light: box.dataset.nibMenu === 'light' });
}

const MARKS = ['pointerdown', 'contextmenu', 'keydown', 'blur'] as const;

export function startMenus(): () => void {
  const look = (changes: MutationRecord[]) => {
    const found = new Set<Element>();
    for (const c of changes) {
      // (Spotify filling in, or changing, one that's open)
      const open = (c.target as Element).closest?.('.nib-menu');
      if (open) {
        const menu = open.matches(MENUS) ? open : open.querySelector(MENUS);
        if (menu) found.add(menu);
        continue;
      }
      // (nor are there any in an open record: every song that came by as it was scrolled was searched for them)
      if ((c.target as Element).closest?.('.nib-drop, .nib-pull')) continue;
      for (const n of c.addedNodes) {
        if (!(n instanceof Element)) continue;
        if (n.matches(MENUS)) found.add(n);
        for (const m of n.querySelectorAll(MENUS)) found.add(m);
      }
    }
    for (const m of found) if (!isOurs(m) || m.closest('.nib-menu')) dressMenu(m);
  };
  // (as it's put in, before the browser draws it)
  const watch = new MutationObserver(timed('drop-downs', look));
  watch.observe(document.body, { childList: true, subtree: true });
  const press = (e: Event) => (pressed = e.target instanceof Element ? e.target : null);
  document.addEventListener('pointerdown', press, true);
  document.addEventListener('contextmenu', rightClicked, true);
  document.addEventListener('keydown', press, true);
  for (const t of MARKS) window.addEventListener(t, markRow, true);
  return () => {
    watch.disconnect();
    document.removeEventListener('pointerdown', press, true);
    document.removeEventListener('contextmenu', rightClicked, true);
    document.removeEventListener('keydown', press, true);
    for (const t of MARKS) window.removeEventListener(t, markRow, true);
    pressed = null;
  };
}
