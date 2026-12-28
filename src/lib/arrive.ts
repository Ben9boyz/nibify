// Spotify's own pages (an artist, a profile, a playlist, search…) come up softly as they open and as you go back, the
// same fade as an artist's discography (nibify.css nib-disco-in). Spotify swaps a page in some time after it says it
// has gone there, often in two goes (its bones, then the page), so what it puts in is caught as it arrives, before it's
// first drawn: nothing shows and then fades. Opacity alone, so the graphics card does it by itself. Not in Lite mode, nor when
// the page comes another way: floating in the sleeve, on a turning record, or with the 2D/3D switch's own fade.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { settings } from './settings.svelte';

const MS = 320;
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** a page still coming this long after isn't faded in: it would only hold it back */
const WAIT_MS = 1600;
const PHOTO = '.under-main-view, [data-testid="background-image"]';

const still = () => settings.lite || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
/** it comes in some other way */
const otherwise = () => ['nib-flipping', 'nib-fade'].some((c) => document.body.classList.contains(c)) || !!document.querySelector('.nib-home-under');

/** What of a new page `node` brings in: the page itself (what's right inside Spotify's `main`), and its wide photo. */
export function arriving(node: Element): Element[] {
  if (node.closest('.nib-home-under, .nib-page-still, .nib-drop')) return [];
  if (node.parentElement?.matches('main') || node.matches(PHOTO)) return node.matches('style') ? [] : [node];
  const main = node.matches('main') ? node : node.querySelector('main');
  return [...(main ? [main] : []), ...[...node.querySelectorAll(PHOTO)].filter((p) => !main?.contains(p))];
}

export function startArrivals(spotify: SpotifyAdapter): Unsubscribe {
  let at = spotify.location();
  let over: ReturnType<typeof setTimeout> | undefined;
  const fade = (el: Element) => {
    // (one inside another that is coming up already comes up with it)
    for (let p: Element | null = el; p; p = p.parentElement) if (coming.has(p)) return;
    coming.add(el);
    const done = () => coming.delete(el);
    el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: MS, easing: EASE }).finished.then(done, done);
  };
  const coming = new Set<Element>();
  const watch = new MutationObserver((changes) => {
    if (otherwise()) return;
    for (const c of changes) for (const n of c.addedNodes) if (n instanceof Element && n.isConnected) arriving(n).forEach(fade);
  });
  const stop = () => {
    clearTimeout(over);
    watch.disconnect();
    coming.clear();
  };
  const off = spotify.onNavigate((path) => {
    const was = at;
    at = path;
    if (path === was) return;
    stop();
    // (within the 2D view: its own pages come up by themselves)
    if (still() || (was.startsWith('/accueil') && path.startsWith('/accueil'))) return;
    const main = document.querySelector('.Root__main-view');
    if (!main) return;
    watch.observe(main, { childList: true, subtree: true });
    over = setTimeout(stop, WAIT_MS);
  });
  return () => {
    off();
    stop();
  };
}
