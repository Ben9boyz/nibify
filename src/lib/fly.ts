// The cover pressed in nibify's own player goes to its place on the page it opens. A name just opens its page: text
// doesn't fly (the owner's ask), nor does a cover in the 2D view, whose page fills it straight away.
import { warmPage } from './room.svelte';
import { openInNibify } from './links';
import { pageOf } from './uri';
import type { SpotifyAdapter } from '../spotify/adapter';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const LIFT_MS = 180;
const FLY_MS = 560;
const WAIT_MS = 3000;

/** where a cover lands on Spotify's pages (in its main view, not the 2D view's own) */
const MAIN = '.Root__main-view';
export const COVER_PLACES = [
  '[data-testid="entity-image"]',
  '.main-entityHeader-image',
  '.main-entityHeader-imagePlaceholder',
  '[data-testid="playlist-image"]',
  '[data-testid="album-image"]',
];

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

/** The flight from `from` to `to`, as transforms on something laid out at `from`: up a little and bigger first
 *  (out of the shelf), then across in an arc, shrinking or growing into place. */
export function flight(from: Box, to: Box): Keyframe[] {
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const mid = `translate(${dx * 0.45}px, ${dy * 0.45 - 40}px) scale(${(1 + sx) / 2 + 0.06}, ${(1 + sy) / 2 + 0.06}) rotate(-2deg)`;
  return [
    { transform: 'translate(0, 0) scale(1)', offset: 0 },
    { transform: 'translate(0, -8px) scale(1.08) rotate(-1deg)', offset: 0.18, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
    { transform: mid, offset: 0.6, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
    { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, offset: 1 },
  ];
}

const pictureOf = (el: Element): string => {
  const img = el instanceof HTMLImageElement ? el : el.querySelector('img');
  return img?.currentSrc || img?.src || (getComputedStyle(el).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1] ?? '');
};

/** what flies: a copy of the cover (its picture) */
function cloneOf(from: Element): HTMLElement {
  const b = boxOf(from);
  const c = document.createElement('div');
  c.className = 'nib-flight cover';
  Object.assign(c.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  const bg = pictureOf(from);
  if (bg) c.style.backgroundImage = `url("${bg}")`;
  document.body.appendChild(c);
  return c;
}

/** the first of `selectors` that's on the page (in Spotify's main view, out of the 2D view) and not in `before` */
function findNew(selectors: string[], before: Set<Element>): Element | null {
  for (const s of selectors) {
    for (const el of document.querySelectorAll(`${MAIN} ${s}`)) {
      if (!before.has(el) && !el.closest('.acc-page') && el.getBoundingClientRect().width > 0) return el;
    }
  }
  return null;
}
const present = (selectors: string[]) => new Set(selectors.flatMap((s) => [...document.querySelectorAll(`${MAIN} ${s}`)]));

function waitFor<T>(find: () => T | null, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const look = () => {
      const found = find();
      if (found || Date.now() - t0 > ms) return resolve(found);
      setTimeout(look, 50);
    };
    look();
  });
}

/** Opens `uri`'s page in Spotify, `from` (a cover) flying to its place there. Without one (a name was pressed), or
 *  with less motion asked for, it just opens. */
export async function flyTo(spotify: SpotifyAdapter, uri: string, from?: Element | null): Promise<void> {
  const page = pageOf(uri);
  if (!page || openInNibify(spotify, uri, from)) return;
  // its own room (colours and blurred cover) read now, while it turns over, so its page shows in them at once
  const pic = from && (from.matches('img') ? (from as HTMLImageElement) : from.querySelector('img'));
  // (the whole picture's address, not the small copy showing: the page asks for its room by it)
  const image = pic?.srcset ? pic.src : pic?.currentSrc || pic?.getAttribute('src');
  if (image && /^spotify:(album|playlist):/.test(uri)) void warmPage(uri, image);
  const cover = !!from && (from.matches('img') || !!from.querySelector('img'));
  if (!from || !cover || reduced() || boxOf(from).width === 0) return spotify.navigate(page);

  const before = present(COVER_PLACES);
  const clone = cloneOf(from);
  const fromBox = boxOf(clone);
  // up out of its place while Spotify opens the page; its landing spot stays empty until it's there
  const lift = clone.animate(flight(fromBox, fromBox).slice(0, 2).map((f, i) => ({ ...f, offset: i })), { duration: LIFT_MS, fill: 'forwards' });
  document.body.classList.add('nib-landing-cover');
  spotify.navigate(page);

  const spot = await waitFor(() => findNew(COVER_PLACES, before), WAIT_MS);
  lift.cancel();
  const done = () => {
    clone.remove();
    document.body.classList.remove('nib-landing-cover');
  };
  if (!spot) {
    // (no place found on the page: it just fades where it is)
    await clone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.catch(() => {});
    return done();
  }
  await clone.animate(flight(fromBox, boxOf(spot)), { duration: FLY_MS, fill: 'forwards' }).finished.catch(() => {});
  done();
}
