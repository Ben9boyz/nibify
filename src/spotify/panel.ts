// Spotify's page, the DOM side of the Spotify seam: keeps the Nibify sidebar in the right panel.
// The sidebar sits on top of Spotify's Now Playing panel rather than replacing it, so Spotify's own Canvas
// <video> stays mounted underneath (the 3D TV corner mirrors its frames). The theme hides what's beneath.
// React closes, re-renders and replaces that panel at will, so a light timer puts the sidebar back.
import type { Unsubscribe } from './adapter';
import { timed } from '../lib/lag';

export const RIGHT_PANEL = '.Root__right-sidebar';

export interface PanelOptions {
  /** Asks Spotify to open its Now Playing panel (the adapter's showNowPlayingPanel). */
  open: () => void;
  /** How often to check that the sidebar is still in place. */
  everyMs?: number;
  /** How long to give Spotify to open the panel before asking again. */
  retryMs?: number;
}

export function keepInRightPanel(host: HTMLElement, { open, everyMs = 500, retryMs = 2000 }: PanelOptions): Unsubscribe {
  let askedAt = -Infinity;
  const check = () => {
    const panel = document.querySelector<HTMLElement>(RIGHT_PANEL);
    // Open means Spotify has put something of its own in the panel; an empty cell may linger while closed.
    const isOpen = panel && [...panel.children].some((c) => c !== host);
    if (panel && isOpen) {
      if (host.parentElement !== panel) panel.appendChild(host);
      return;
    }
    if (Date.now() - askedAt < retryMs) return;
    host.remove();
    askedAt = Date.now();
    open();
  };
  check();
  const timer = setInterval(timed('right panel: sidebar in place', check), everyMs);
  return () => {
    clearInterval(timer);
    host.remove();
  };
}

/** Spotify's Friend Activity, as its panel names itself (English and Norwegian Spotify; since 1.3 "Listening
 *  activity") */
const FRIENDS = /friend activity|listening activity|venneaktivitet|lytteaktivitet/i;

/** Is Spotify's Friend Activity what its right panel holds now (under the Nibify sidebar)? Found by what the panel
 *  calls itself, not by class name. */
export function friendsShown(): boolean {
  const panel = document.querySelector(RIGHT_PANEL);
  if (!panel) return false;
  for (const el of panel.querySelectorAll<HTMLElement>(':scope > :not(#nibify-sidebar) :is(h1, h2, h3, [aria-label])')) {
    if (el.closest('#nibify-sidebar')) continue;
    if (FRIENDS.test(el.getAttribute('aria-label') ?? '') || (/^H\d$/.test(el.tagName) && FRIENDS.test(el.textContent ?? ''))) return true;
  }
  return false;
}

/** Spotify's Friend Activity button, in its top bar: found by what it says it is (label, test id), in any language
 *  nibify knows */
const FRIENDS_BUTTON = /friend|buddy|listening activity|venneaktivitet|lytteaktivitet/i;
export function isFriendsButton(el: Element | null): el is HTMLElement {
  const b = el?.closest?.('button, [role="button"]');
  if (!b || b.closest('#nibify-sidebar, .Root__main-view, .Root__right-sidebar')) return false;
  return FRIENDS_BUTTON.test(`${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('data-testid') ?? ''} ${b.getAttribute('title') ?? ''}`);
}

/** What the right panel holds, for the Friend Activity report: each of Spotify's parts in it, by what it says it is
 *  (tag, test id, role, label, its headings), and the top bar's Friend Activity buttons. No names of friends. */
export function panelReport(): Record<string, unknown> {
  const panel = document.querySelector(RIGHT_PANEL);
  const describe = (el: Element) => ({
    tag: el.tagName.toLowerCase(),
    testid: el.getAttribute('data-testid'),
    role: el.getAttribute('role'),
    label: el.getAttribute('aria-label'),
    classes: el.classList.length,
    children: el.children.length,
  });
  return {
    panel: panel
      ? {
          open: [...panel.children].some((c) => c.id !== 'nibify-sidebar'),
          parts: [...panel.children].filter((c) => c.id !== 'nibify-sidebar').map((c) => ({
            ...describe(c),
            headings: [...c.querySelectorAll('h1, h2, h3')].slice(0, 6).map((h) => h.textContent?.trim().slice(0, 40)),
            labelled: [...c.querySelectorAll('[aria-label]')].slice(0, 12).map((e) => e.getAttribute('aria-label')!.slice(0, 40)),
            testids: [...new Set([...c.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].slice(0, 20),
          })),
        }
      : null,
    friendsButtons: [...document.querySelectorAll('button, [role="button"]')].filter(isFriendsButton).map((b) => ({ ...describe(b), pressed: b.getAttribute('aria-pressed'), expanded: b.getAttribute('aria-expanded') })),
    friendsShown: friendsShown(),
    stepAside: document.body.classList.contains('nib-friends'),
  };
}

/** While Spotify shows its Friend Activity in the right panel (its top bar's button), the Nibify sidebar steps aside
 *  (the body class nib-friends; the look is in nibify.css); pressed again, or closed, the sidebar is back.
 *  It steps aside once Spotify's panel says it's its Friend Activity, or, pressed, once Spotify has swapped what its
 *  panel holds (the owner's Spotify may call it otherwise), never before, so Spotify's own Now Playing doesn't show
 *  for a moment first. The next press turns it off, and it's off again when Spotify's panel closes or once it shows
 *  its Now Playing again. Option-click on the button calls `report` instead (for the
 *  owner to paste back) and leaves Spotify alone. */
export function letFriendsShow({ everyMs = 400, report }: { everyMs?: number; report?: () => void } = {}): Unsubscribe {
  let pressed = false;
  // what the panel held as the button was pressed: once it holds something else, Spotify has shown its Friend Activity
  let before: Element[] | null = null;
  let changed = false;
  // pressed to close: the sidebar is back at once, while Spotify still shows its Friend Activity a moment longer
  let closing = false;
  // (Spotify's panel watched as it changes, so the sidebar steps aside the moment it has its Friend Activity in)
  let watched: Element | null = null;
  const watch = new MutationObserver(timed('right panel: Friend Activity', () => check()));
  const parts = () => [...(document.querySelector(RIGHT_PANEL)?.children ?? [])].filter((c) => c.id !== 'nibify-sidebar');
  const check = () => {
    const panel = document.querySelector(RIGHT_PANEL);
    if (panel !== watched) {
      watch.disconnect();
      if (panel) watch.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] });
      watched = panel;
    }
    const now = parts();
    if (pressed && !now.length) pressed = false;
    if (pressed && before) {
      const differs = now.length !== before.length || now.some((c, i) => c !== before![i]);
      if (differs) changed = true;
      // (back to what it held: Spotify went back to its Now Playing)
      else if (changed) pressed = false;
    }
    // (only once Spotify has put its Friend Activity in: stepping aside at the press showed Spotify's own Now Playing
    // for a moment first)
    const shown = friendsShown();
    if (closing && !shown) closing = false;
    document.body.classList.toggle('nib-friends', !closing && ((pressed && changed) || shown));
  };
  const click = (e: MouseEvent) => {
    if (!isFriendsButton(e.target as Element)) return;
    if (e.altKey && report) {
      e.preventDefault();
      e.stopImmediatePropagation();
      report();
      return;
    }
    const open = document.body.classList.contains('nib-friends');
    closing = open;
    pressed = !open && !pressed;
    before = pressed ? parts() : null;
    changed = false;
    check();
  };
  document.addEventListener('click', click, true);
  check();
  const timer = setInterval(timed('right panel: Friend Activity', check), everyMs);
  return () => {
    clearInterval(timer);
    watch.disconnect();
    document.removeEventListener('click', click, true);
    document.body.classList.remove('nib-friends');
  };
}
