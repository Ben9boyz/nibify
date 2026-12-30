// Spotify's top bar as one row: every button in it as large, on the same glass, its icon as large (nibify.css .nib-top-…).
// They're Spotify's own, Spicetify's (the views) and nibify's, each made its own way. And the window's corner on Windows, where
// its – ▢ ✕ lie on a shade of Windows' own that nothing in the page can take away: the room under them is lit up by as much as
// they're shaded, so it's one room to the edge.
//
// One Home, Spotify's own beside its search, where its users look for it (the owner's ask). It opens whichever Home is chosen
// (home.ts); Spicetify's own button for the 2D view, at the far left, goes while there is one.
import { homePath, isHome, VIEW_PATHS } from './home';
import { every } from './lib/beat';
import { timed } from './lib/lag';
import { profile } from './settingsButton';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';

const NAV = '#global-nav-bar, .Root__globalNav';
/** the views' buttons, and nibify's own beside them */
const VIEWS = '.custom-navlink, #nibify-podcasts';
/** Spotify's own Home, found as compact does to hide it (Themes/Compact/user.css) */
const HOME = '.main-globalNav-searchContainer > button:first-child, button[aria-label="Home"]:not(.custom-navlink)';
let seen = '(not yet)';
/** Which buttons it took for the row's, for the Report. */
export const topBarReport = (): string => seen;

/** (never a view's button: Spicetify's may come to lie there) */
const homeIn = (nav: Element) => [...nav.querySelectorAll<HTMLElement>(HOME)].find((b) => !b.matches(VIEWS) && !b.closest('form')) ?? null;

/** The buttons of the row: the views', and Spotify's to the right of its search (what's new, friends) */
export function rowIn(nav: Element): HTMLElement[] {
  const search = nav.querySelector('form, [role="search"]')?.getBoundingClientRect();
  const me = profile();
  const right = [...nav.querySelectorAll<HTMLElement>('button, a')].filter((b) => {
    if (b.closest('form, #nibify-settings') || b.matches(VIEWS) || (me && (b.contains(me) || me.contains(b)))) return false;
    if (!b.querySelector('svg') || b.textContent?.trim()) return false;
    const r = b.getBoundingClientRect();
    return !!search && r.width > 0 && r.left >= search.right;
  });
  const home = homeIn(nav);
  return [...new Set([...(home ? [home] : []), ...nav.querySelectorAll<HTMLElement>(VIEWS), ...right])];
}

export function startTopBar({ everyMs = 1000, windows = /win/i.test(navigator.platform), spotify }: { everyMs?: number; windows?: boolean; spotify?: SpotifyAdapter } = {}): Unsubscribe {
  document.body.classList.toggle('nib-win', windows);
  const marked = new Set<Element>();
  const mark = (el: Element, name: string) => {
    if (!el.classList.contains(name)) el.classList.add(name);
    marked.add(el);
  };
  let home: HTMLElement | null = null;
  /** Home is lit on the Home you have */
  const lit = () => {
    if (!home || !spotify) return;
    const at = spotify.location();
    home.classList.toggle('nib-top-on', homePath() === '/' ? isHome(at) : at.startsWith(VIEW_PATHS['2d']));
  };
  // (straight to nibify's: by way of Spotify's own Home, that page was built only to be left)
  const pressed = (e: Event) => {
    if (!spotify || homePath() === '/' || !home?.contains(e.target as Node)) return;
    if (e instanceof MouseEvent && (e.button || e.ctrlKey || e.metaKey || e.shiftKey)) return;
    e.preventDefault();
    e.stopPropagation();
    spotify.navigate(homePath());
  };
  document.addEventListener('click', pressed, true);
  const stopGoing = spotify?.onNavigate(lit);
  const look = () => {
    const nav = document.querySelector(NAV);
    if (!nav) return;
    const row = rowIn(nav);
    // (the 2D view's own button is a second house: it goes, but only where Home is there to press: nibify.css)
    home = homeIn(nav);
    if (home) mark(home, 'nib-top-home');
    const twoD = row.find((b) => b.matches('.custom-navlink') && !/cd.?shelf/i.test(`${b.getAttribute('aria-label')} ${b.getAttribute('href')}`));
    if (twoD && home) mark(twoD, 'nib-top-gone');
    else twoD?.classList.remove('nib-top-gone');
    for (const b of row) {
      mark(b, 'nib-top-round');
      b.classList.toggle('nib-top-on', b.getAttribute('aria-current') === 'page' || /(^|[\s_-])active/i.test(b.className));
    }
    lit();
    const me = profile();
    if (me) mark(me, 'nib-top-me');
    // (the same room between them: what holds them says how much)
    for (const b of [...row, ...(me ? [me] : [])]) {
      let holds = b.parentElement;
      while (holds && holds !== nav && holds.childElementCount === 1) holds = holds.parentElement;
      if (holds && holds !== nav) mark(holds, 'nib-top-row');
    }
    // (Spotify's own zoom, which the window's corner doesn't follow)
    const zoom = Number(document.querySelector<HTMLElement>('.Root')?.style.getPropertyValue('--zoom-level')) || 100;
    const now = String(zoom / 100);
    if (document.body.style.getPropertyValue('--nib-zoom') !== now) document.body.style.setProperty('--nib-zoom', now);
    seen = [...row, ...(me ? [me] : [])]
      .map((b) => {
        const r = b.getBoundingClientRect();
        return `${b === me ? 'profile' : (b.getAttribute('aria-label') ?? b.tagName.toLowerCase()).slice(0, 24)} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`;
      })
      .join(' | ');
  };
  look();
  const timer = every(timed('the top bar', look), everyMs);
  return () => {
    timer();
    stopGoing?.();
    document.removeEventListener('click', pressed, true);
    document.body.classList.remove('nib-win');
    document.body.style.removeProperty('--nib-zoom');
    for (const el of marked) el.classList.remove('nib-top-round', 'nib-top-on', 'nib-top-me', 'nib-top-row', 'nib-top-home', 'nib-top-gone');
  };
}
