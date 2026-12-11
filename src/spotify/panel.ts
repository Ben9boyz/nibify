// Spotify's page, the DOM side of the Spotify seam: keeps the Nibify sidebar in the right panel.
// The sidebar sits on top of Spotify's Now Playing panel rather than replacing it, so Spotify's own Canvas
// <video> stays mounted underneath (the 3D TV corner mirrors its frames). The theme hides what's beneath.
// React closes, re-renders and replaces that panel at will, so a light timer puts the sidebar back.
import type { Unsubscribe } from './adapter';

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
  const timer = setInterval(check, everyMs);
  return () => {
    clearInterval(timer);
    host.remove();
  };
}

/** Spotify's Friend Activity, as its panel names itself (English and Norwegian Spotify) */
const FRIENDS = /friend activity|venneaktivitet/i;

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

/** While Spotify shows its Friend Activity in the right panel (its top bar's button), the Nibify sidebar steps aside
 *  (the body class nib-friends; the look is in nibify.css); pressed again, or closed, the sidebar is back. */
export function letFriendsShow({ everyMs = 400 } = {}): Unsubscribe {
  const check = () => document.body.classList.toggle('nib-friends', friendsShown());
  check();
  const timer = setInterval(check, everyMs);
  return () => {
    clearInterval(timer);
    document.body.classList.remove('nib-friends');
  };
}
