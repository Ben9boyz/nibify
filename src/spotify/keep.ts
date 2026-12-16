// Keeps one of Nibify's parts inside one of Spotify's elements, which React may re-render or replace at will: a
// light timer puts it back (as panel.ts does for the sidebar). The DOM side of the Spotify seam.
import type { Unsubscribe } from './adapter';
import { timed } from '../lib/lag';

export function keepInside(host: HTMLElement, find: () => Element | null, { first = false, everyMs = 500 } = {}): Unsubscribe {
  const check = () => {
    const spot = find();
    if (!spot) return host.remove();
    if (host.parentElement === spot && (!first || spot.firstElementChild === host)) return;
    if (first) spot.prepend(host);
    else spot.appendChild(host);
  };
  check();
  const timer = setInterval(timed('keeping parts in place', check), everyMs);
  return () => {
    clearInterval(timer);
    host.remove();
  };
}

/** Keeps `host` just before the element `find` gives; while there is none, in `fallback` (and calls `placed`). */
export function keepBefore(
  host: HTMLElement,
  find: () => Element | null,
  { fallback = document.body, everyMs = 500, placed = (_found: boolean) => {} } = {},
): Unsubscribe {
  const check = () => {
    const spot = find();
    if (spot && host.nextElementSibling !== spot) spot.before(host);
    else if (!spot && host.parentElement !== fallback) fallback.appendChild(host);
    placed(!!spot);
  };
  check();
  const timer = setInterval(timed('keeping parts in place', check), everyMs);
  return () => {
    clearInterval(timer);
    host.remove();
  };
}

/** Keeps `host` just before the element `before` gives, else first inside the one `inside` gives; out of the page
 *  while there's neither. */
export function keepBeforeOrFirst(host: HTMLElement, before: () => Element | null, inside: () => Element | null, { everyMs = 500 } = {}): Unsubscribe {
  const check = () => {
    const spot = before();
    if (spot && spot !== host) {
      if (host.nextElementSibling !== spot) spot.before(host);
      return;
    }
    const parent = inside();
    if (!parent) return host.remove();
    if (parent.firstElementChild !== host) parent.prepend(host);
  };
  check();
  const timer = setInterval(timed('keeping parts in place', check), everyMs);
  return () => {
    clearInterval(timer);
    host.remove();
  };
}

/** Keeps `host` just after the element `find` gives; out of the page while there's none. */
export function keepAfter(host: HTMLElement, find: () => Element | null, { everyMs = 500 } = {}): Unsubscribe {
  const check = () => {
    const spot = find();
    if (!spot) return host.remove();
    if (spot.nextElementSibling !== host) spot.after(host);
  };
  check();
  const timer = setInterval(timed('keeping parts in place', check), everyMs);
  return () => {
    clearInterval(timer);
    host.remove();
  };
}
