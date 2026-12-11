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
    if (panel) {
      if (host.parentElement !== panel) panel.appendChild(host);
      return;
    }
    if (Date.now() - askedAt < retryMs) return;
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
