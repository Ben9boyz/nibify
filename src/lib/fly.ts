// Opening an album, a playlist or an artist the way a record comes off the shelf. A cover in the 2D view lifts out of
// its slot, turns over as it grows, and its back is the sleeve Spotify's own page floats in (lib/sleeve.ts), the page
// showing on it as it lands: as nibify's pulled-out sleeve did, but the page is Spotify's, so Back, right-click and
// everything on it are Spotify's. Back to the 2D view plays it backwards: the sleeve turns over to the cover, shrinks
// and slides home into its slot. A name lifts out of its place and flies into the page's title.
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
const FLIP_MS = 820;
/** the sleeve's inset in Spotify's main view (nibify.css, body.nib-sleeve) */
const SLEEVE_INSET = 12;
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

/** The turn, as boxes and turns on something laid out at `from`: up out of the shelf a little bigger and towards
 *  the middle, then over (rotateY 180°) while growing to fill `to`. `back` plays it the other way: from `to` turned
 *  over, back round to the cover and into `from`. */
export function flip(from: Box, to: Box, back = false): Keyframe[] {
  const px = (b: Box) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  const lift: Box = {
    width: from.width * 1.25,
    height: from.height * 1.25,
    left: from.left + (to.left + to.width / 2 - (from.left + from.width / 2)) * 0.2 - from.width * 0.125,
    top: from.top + (to.top + to.height / 2 - (from.top + from.height / 2)) * 0.2 - from.height * 0.125,
  };
  const out: Keyframe[] = [
    { ...px(from), transform: 'perspective(1800px) rotateY(0deg)', offset: 0, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    { ...px(lift), transform: 'perspective(1800px) rotateY(0deg) translateZ(60px)', offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' },
    { ...px(to), transform: 'perspective(1800px) rotateY(180deg)', offset: 1 },
  ];
  if (!back) return out;
  // (backwards, each step keeps its easing for the stretch it now leads into)
  return [
    { ...out[2], offset: 0, easing: 'cubic-bezier(0.5, 0, 0.5, 1)' },
    { ...out[1], offset: 0.7, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
    { ...out[0], offset: 1 },
  ].map(({ easing, ...f }) => (easing ? { ...f, easing } : f)) as Keyframe[];
}

/** where the sleeve floats: Spotify's main view, a little inside it */
function sleeveBox(): Box {
  const main = document.querySelector(MAIN);
  const r = main ? boxOf(main) : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  return { left: r.left + SLEEVE_INSET, top: r.top + SLEEVE_INSET, width: r.width - 2 * SLEEVE_INSET, height: r.height - 2 * SLEEVE_INSET };
}

/** what turns over: the cover on its front, the sleeve's ground on its back (nibify.css .nib-flip) */
function flipperOf(at: Box, cover: string): HTMLElement {
  const c = document.createElement('div');
  c.className = 'nib-flip';
  Object.assign(c.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
  const front = document.createElement('div');
  front.className = 'nib-flip-front';
  if (cover) front.style.backgroundImage = `url("${cover}")`;
  const back = document.createElement('div');
  back.className = 'nib-flip-back';
  c.append(front, back);
  document.body.appendChild(c);
  return c;
}
const pictureOf = (el: Element): string => {
  const img = el instanceof HTMLImageElement ? el : el.querySelector('img');
  return img?.currentSrc || img?.src || (getComputedStyle(el).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1] ?? '');
};

/** what flies: a copy of the cover (its picture) or of the name (its text, as it looks) */
function cloneOf(from: Element, kind: 'cover' | 'name'): HTMLElement {
  const b = boxOf(from);
  const c = document.createElement('div');
  c.className = `nib-flight ${kind}`;
  Object.assign(c.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  if (kind === 'cover') {
    const bg = pictureOf(from);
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
  if (kind === 'cover' && from.matches(SLOT) && PAGES_IN_SLEEVE.test(page)) return turnOver(spotify, uri, page, from as HTMLElement);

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

const PAGES_IN_SLEEVE = /^\/(album|playlist)\//;

/** A cover off the shelf: it turns over into the sleeve, Spotify's page showing on its back as it lands. The page is
 *  held hidden while it turns (body.nib-flipping), then shown, and the copy lets go. */
async function turnOver(spotify: SpotifyAdapter, uri: string, page: string, slot: HTMLElement): Promise<void> {
  const from = boxOf(slot);
  const flipper = flipperOf(from, pictureOf(slot));
  slot.style.visibility = 'hidden';
  document.body.classList.add('nib-flipping');
  last = { uri, page };
  spotify.navigate(page);
  await flipper.animate(flip(from, sleeveBox()), { duration: FLIP_MS, fill: 'forwards' }).finished.catch(() => {});
  document.body.classList.remove('nib-flipping');
  slot.style.visibility = '';
  await flipper.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished.catch(() => {});
  flipper.remove();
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
    // the sleeve turns back over to the cover, shrinks and slides into its slot as the 2D view comes back
    const to = sleeveBox();
    const flipper = flipperOf(to, '');
    flipper.style.transform = 'perspective(1800px) rotateY(180deg)';
    void waitFor(() => document.querySelector<HTMLElement>(`[data-uri="${CSS.escape(f.uri)}"] :is(${SLOT})`), WAIT_MS).then(async (slot) => {
      if (!slot) {
        await flipper.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.catch(() => {});
        return flipper.remove();
      }
      (flipper.firstElementChild as HTMLElement).style.backgroundImage = `url("${pictureOf(slot)}")`;
      slot.style.visibility = 'hidden';
      await flipper.animate(flip(boxOf(slot), to, true), { duration: FLIP_MS, fill: 'forwards' }).finished.catch(() => {});
      slot.style.visibility = '';
      flipper.remove();
    });
  });
}
