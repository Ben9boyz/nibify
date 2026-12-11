// Keeps one of Nibify's parts inside one of Spotify's elements, which React may re-render or replace at will: a
// light timer puts it back (as panel.ts does for the sidebar). The DOM side of the Spotify seam.
import type { Unsubscribe } from './adapter';

export function keepInside(host: HTMLElement, find: () => Element | null, { first = false, everyMs = 500 } = {}): Unsubscribe {
  const check = () => {
    const spot = find();
    if (!spot) return host.remove();
    if (host.parentElement === spot && (!first || spot.firstElementChild === host)) return;
    if (first) spot.prepend(host);
    else spot.appendChild(host);
  };
  check();
  const timer = setInterval(check, everyMs);
  return () => {
    clearInterval(timer);
    host.remove();
  };
}
