// Opening an album, a playlist or an artist the way a record comes off the shelf: what you clicked (a cover, or a
// name) lifts out of its place and flies to where it sits on Spotify's own page for it, the cover into the page's
// header, a name into its title. Spotify's own page, dressed in the room (nibify.css), does the rest, so Back,
// right-click and everything on it are Spotify's. Back to the 2D view, a cover flies home into its slot.
import { VIEW_PATHS } from '../home';
import { pageOf } from './uri';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const LIFT_MS = 180;
const FLY_MS = 560;
const WAIT_MS = 3000;

/** where things land on Spotify's pages (in its main view, not the 2D view's own) */
const MAIN = '.Root__main-view';
export const LANDING = {
  cover: [
    '[data-testid="entity-image"]',
    '.main-entityHeader-image',
    '.main-entityHeader-imagePlaceholder',
    '[data-testid="playlist-image"]',
    '[data-testid="album-image"]',
  ],
  name: ['[data-testid="entityTitle"] h1', '[data-testid="entityTitle"]', '.main-entityHeader-title h1', '.main-entityHeader-title'],
};
/** the cover's place in the 2D view's cards */
const SLOT = '.acc-cover, .acc-tile-img';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

/** The flight from `from` to `to`, as transforms on something laid out at `from`: up a little and bigger first
 *  (out of the shelf), then across in an arc, shrinking or growing into place. A name keeps its shape (`even`). */
export function flight(from: Box, to: Box, even = false): Keyframe[] {
  let sx = to.width / from.width;
  let sy = to.height / from.height;
  if (even) sx = sy = to.height / from.height;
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

/** what flies: a copy of the cover (its picture) or of the name (its text, as it looks) */
function cloneOf(from: Element, kind: 'cover' | 'name'): HTMLElement {
  const b = boxOf(from);
  const c = document.createElement('div');
  c.className = `nib-flight ${kind}`;
  Object.assign(c.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  if (kind === 'cover') {
    const img = from instanceof HTMLImageElement ? from : from.querySelector('img');
    const bg = img?.currentSrc || img?.src || (getComputedStyle(from).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1] ?? '');
    if (bg) c.style.backgroundImage = `url("${bg}")`;
  } else {
    const cs = getComputedStyle(from);
    c.textContent = from.textContent;
    Object.assign(c.style, { font: cs.font, letterSpacing: cs.letterSpacing, color: cs.color, lineHeight: `${b.height}px` });
  }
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

/** the flight the last cover took: Back to the 2D view flies it home */
let last: { uri: string; page: string } | null = null;

/** Opens `uri`'s page in Spotify, `from` (a cover, or a name) flying to its place there. Without `from`, or with
 *  less motion asked for, it just opens. */
export async function flyTo(spotify: SpotifyAdapter, uri: string, from?: Element | null): Promise<void> {
  const page = pageOf(uri);
  if (!page) return;
  const kind: 'cover' | 'name' = from && (from.matches(`img, ${SLOT}`) || from.querySelector('img')) ? 'cover' : 'name';
  if (!from || reduced() || boxOf(from).width === 0) return spotify.navigate(page);

  const targets = LANDING[kind];
  const before = present(targets);
  const clone = cloneOf(from, kind);
  const fromBox = boxOf(clone);
  // up out of its place while Spotify opens the page; its landing spot stays empty until it's there
  const lift = clone.animate(flight(fromBox, fromBox).slice(0, 2).map((f, i) => ({ ...f, offset: i })), { duration: LIFT_MS, fill: 'forwards' });
  if (kind === 'cover' && from.matches(SLOT)) (from as HTMLElement).style.visibility = 'hidden';
  document.body.classList.add(`nib-landing-${kind}`);
  if (kind === 'cover') last = { uri, page };
  spotify.navigate(page);

  const spot = await waitFor(() => findNew(targets, before), WAIT_MS);
  lift.cancel();
  const done = () => {
    clone.remove();
    document.body.classList.remove(`nib-landing-${kind}`);
    if (from instanceof HTMLElement) from.style.visibility = '';
  };
  if (!spot) {
    // (no place found on the page: it just fades where it is)
    await clone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.catch(() => {});
    return done();
  }
  await clone.animate(flight(fromBox, boxOf(spot), kind === 'name'), { duration: FLY_MS, fill: 'forwards' }).finished.catch(() => {});
  done();
}

/** Back (or Home) to the 2D view from the page a cover flew to: it flies home into its slot. */
export function startFlightsHome(spotify: SpotifyAdapter): Unsubscribe {
  let at = spotify.location();
  return spotify.onNavigate((path) => {
    const was = at;
    at = path;
    const f = last;
    if (!f || was !== f.page || !path.startsWith(VIEW_PATHS['2d']) || reduced()) return;
    last = null;
    // (Spotify's page is still there for a moment: the cover leaves from its header)
    const header = findNew(LANDING.cover, new Set());
    if (!header) return;
    const clone = cloneOf(header, 'cover');
    const fromBox = boxOf(clone);
    void waitFor(() => document.querySelector<HTMLElement>(`[data-uri="${CSS.escape(f.uri)}"] :is(${SLOT})`), WAIT_MS).then(async (slot) => {
      if (!slot) return clone.remove();
      slot.style.visibility = 'hidden';
      await clone.animate(flight(fromBox, boxOf(slot)), { duration: FLY_MS, fill: 'forwards' }).finished.catch(() => {});
      slot.style.visibility = '';
      clone.remove();
    });
  });
}
