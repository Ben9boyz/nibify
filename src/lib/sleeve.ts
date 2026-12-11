// Spotify's own album, playlist and artist pages, in a floating sleeve over the room, as nibify's own pulled-out
// sleeve was: the body class nib-sleeve (the look is in nibify.css), and a ✕ in its corner. ✕ and Esc close it,
// which is Spotify's own Back, so it goes back to where it opened from, the 2D view or anywhere else. On an album
// or a playlist, the header's cover becomes nibify's own sleeve with its record (parts/PageSleeve.svelte).
// Opened from the 2D view, the 2D view stays underneath as you left it (Spotify swaps it out, so a still copy of it,
// taken as you leave), a little dimmed; a click on it closes the sleeve, as nibify's own did.
import { mount, unmount } from 'svelte';
import PageSleeve from '../parts/PageSleeve.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { keepInside } from '../spotify/keep';
import { LANDING } from './fly';
import { VIEW_PATHS } from '../home';

const PAGES = /^\/(album|playlist|artist)\//;

export function startSleeve(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'nib-sleeve-x';
  x.setAttribute('aria-label', 'Close');
  x.title = 'Close (Esc)';
  x.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  // Back, unless Spotify opened right on this page (a spotify: link) and there is nothing to go back to: then home
  let moved = false;
  const close = () => (moved ? spotify.back() : spotify.navigate('/'));
  x.addEventListener('click', close);

  // the header's cover, dressed as nibify's sleeve; looked for again as React draws the page
  let dressed: { spot: Element; host: HTMLElement; app: ReturnType<typeof mount> } | null = null;
  const undress = () => {
    if (!dressed) return;
    void unmount(dressed.app);
    dressed.host.remove();
    dressed.spot.classList.remove('nib-has-sleeve');
    dressed = null;
  };
  const dress = () => {
    const [, kind, id] = spotify.location().match(/^\/(album|playlist)\/([^/?#]+)/) ?? [];
    const cover = kind ? LANDING.cover.map((s) => document.querySelector(`.Root__main-view ${s}`)).find(Boolean) : null;
    const spot = cover?.tagName === 'IMG' ? cover.parentElement : cover;
    if (dressed && (dressed.spot !== spot || !dressed.host.isConnected)) undress();
    if (!spot || dressed) return;
    const img = spot.querySelector('img') ?? (cover as HTMLImageElement | null);
    const image = img?.currentSrc || img?.getAttribute('src') || null;
    const title = document.querySelector(`.Root__main-view :is(${LANDING.name.join(', ')})`)?.textContent?.trim() ?? '';
    const host = document.createElement('span');
    host.className = 'nib-page-sleeve';
    spot.classList.add('nib-has-sleeve');
    spot.appendChild(host);
    dressed = { spot, host, app: mount(PageSleeve, { target: host, props: { spotify, uri: `spotify:${kind}:${id}`, image, title } }) };
  };
  const dressTimer = setInterval(dress, everyMs);

  // the 2D view underneath: a still copy, kept first in Spotify's main view while the sleeve floats over it
  let under: { host: HTMLElement; keep: Unsubscribe; watch: MutationObserver; late: ReturnType<typeof setTimeout> } | null = null;
  const dropUnder = () => {
    if (!under) return;
    under.keep();
    under.watch.disconnect();
    clearTimeout(under.late);
    under = null;
  };
  const takeUnder = () => {
    const copied = homeUnder(close);
    if (!copied) return;
    const { host, align } = copied;
    // (at the end, never moved again: its stacking puts it under the sleeve, and a move would draw it afresh)
    const keep = keepInside(host, () => document.querySelector('.Root__main-view'), { everyMs });
    // right over the real one, to the pixel, before either is drawn again
    align();
    // it dims only once the real 2D view has gone (Spotify swaps it out when its page is ready) or is hidden by the
    // cover turning over: dimmed sooner, it would do it unseen under the real one and then appear dimmed at once
    const dim = () => {
      if (host.classList.contains('dim')) return;
      const real = document.querySelector('.Root__main-view .main-view-container .acc-page');
      if (real && !document.body.classList.contains('nib-flipping')) return;
      // (a frame first, undimmed, so the fade has somewhere to start from)
      requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add('dim')));
      watch.disconnect();
    };
    const watch = new MutationObserver(dim);
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    // (whatever happens, never left undimmed)
    const late = setTimeout(() => host.classList.add('dim'), 4000);
    dim();
    under = { host, keep, watch, late };
  };

  let keep: Unsubscribe | null = null;
  let at = spotify.location();
  const show = (path: string) => {
    const was = at;
    at = path;
    undress();
    const on = PAGES.test(path);
    // (first, so the copy underneath is shown, and so laid out, when it's lined up)
    document.body.classList.toggle('nib-sleeve', on);
    if (!on) dropUnder();
    // (from the 2D view into a sleeve: the 2D view stays underneath, until the sleeve closes)
    else if (was.startsWith(VIEW_PATHS['2d'])) {
      dropUnder();
      takeUnder();
    }
    if (on && !keep) keep = keepInside(x, () => document.querySelector('.Root__main-view'), { everyMs });
    if (!on && keep) {
      keep();
      keep = null;
    }
    if (on) dress();
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !document.body.classList.contains('nib-sleeve')) return;
    const t = e.target as Element | null;
    if (t?.closest?.('input, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]')) return;
    e.preventDefault();
    close();
  };
  show(spotify.location());
  const off = spotify.onNavigate((path) => {
    moved = true;
    show(path);
  });
  window.addEventListener('keydown', onEsc);
  return () => {
    off();
    clearInterval(dressTimer);
    undress();
    window.removeEventListener('keydown', onEsc);
    keep?.();
    dropUnder();
    document.body.classList.remove('nib-sleeve');
  };
}

/** A still copy of the 2D view as it is now (scrolled as it is, an album out of its slot left empty), to lie under
 *  the sleeve: seen but not used (inert, no ids, no album uris, so nothing takes it for the real one). A click on it
 *  calls `onclick`. Null when the 2D view isn't there. */
export function homeUnder(onclick: () => void): { host: HTMLElement; align: () => void } | null {
  const page = document.querySelector('.Root__main-view .acc-page');
  if (!page) return null;
  const view = page.closest('.main-view-container') ?? page;
  // a card you can see, and where it is on screen: once the copy is in, it's moved so its card is right there
  const originals = [view, ...view.querySelectorAll('*')];
  const top = view.getBoundingClientRect().top;
  const mark = originals.findIndex((el) => el.matches('.acc-card, .acc-tile') && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().bottom > top);
  const markBox = mark >= 0 ? originals[mark]!.getBoundingClientRect() : null;
  const copy = view.cloneNode(true) as HTMLElement;
  // (where it was scrolled: React's scroll isn't in the copy)
  const scrolled = originals.flatMap((el, i) => (el.scrollTop || el.scrollLeft ? [[i, el.scrollTop, el.scrollLeft] as const] : []));
  for (const el of [copy, ...copy.querySelectorAll('*')]) {
    el.removeAttribute('id');
    el.removeAttribute('data-uri');
    el.removeAttribute('data-testid');
  }
  copy.classList.remove('main-view-container');
  copy.classList.add('nib-home-copy');
  copy.inert = true;
  // its covers are already loaded: shown at once, not one by one as a lazy picture comes into view
  for (const img of copy.querySelectorAll('img')) {
    img.removeAttribute('loading');
    img.decoding = 'sync';
  }
  // where it was scrolled, held by moving what's inside rather than by scrolling (which a copy forgets, and moving it
  // would lose): drawn right the first time
  const all = [copy, ...copy.querySelectorAll('*')];
  for (const [i, top, left] of scrolled) {
    const el = all[i] as HTMLElement | undefined;
    if (!el) continue;
    el.style.overflow = 'hidden';
    for (const child of el.children) (child as HTMLElement).style.translate = `${-left}px ${-top}px`;
  }
  const host = document.createElement('div');
  host.className = 'nib-home-under';
  host.setAttribute('aria-hidden', 'true');
  host.title = 'Back';
  host.appendChild(copy);
  host.addEventListener('click', onclick);
  const align = () => {
    if (!markBox || !host.isConnected) return;
    const there = (all[mark] as Element | undefined)?.getBoundingClientRect();
    // (not laid out, so nowhere to measure from: left as it is rather than thrown across the screen)
    if (!there || !there.width || !markBox.width) return;
    const dx = markBox.left - there.left;
    const dy = markBox.top - there.top;
    if (dx || dy) copy.style.translate = `${dx}px ${dy}px`;
  };
  return { host, align };
}
