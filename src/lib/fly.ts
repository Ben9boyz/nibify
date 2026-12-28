// Opening an album, a playlist or an artist the way a record comes off the shelf. A cover in the 2D view lifts out of
// its slot, turns over as it grows, and its back is the sleeve Spotify's own page floats in (lib/sleeve.ts), the page
// showing on it as it lands: as nibify's pulled-out sleeve did, but the page is Spotify's, so Back, right-click and
// everything on it are Spotify's. Back to the 2D view plays it backwards: the sleeve turns over to the cover, shrinks
// and slides home into its slot. A name lifts out of its place and flies into the page's title, but for an artist's, whose
// page just opens (the owner's ask).
import { warmPage } from './room.svelte';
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
/** going home is quicker than coming out */
const HOME_MS = 600;
/** the sleeve in Spotify's main view (nibify.css, body.nib-sleeve): this far in from every side, this wide at most */
export const SLEEVE = { gap: 32, widest: 1180 };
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
/** where a turning cover is at its highest: a little bigger, a fifth of the way towards where it's going */
const liftOf = (from: Box, to: Box): Box => ({
  width: from.width * 1.25,
  height: from.height * 1.25,
  left: from.left + (to.left + to.width / 2 - (from.left + from.width / 2)) * 0.2 - from.width * 0.125,
  top: from.top + (to.top + to.height / 2 - (from.top + from.height / 2)) * 0.2 - from.height * 0.125,
});

export function flip(from: Box, to: Box, back = false): Keyframe[] {
  const px = (b: Box) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  const lift = liftOf(from, to);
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

/** Lets a turned card go: each face fades on its own. (Fading the card itself would flatten its 3D for the fade, and
 *  its front, the cover, would flash through its back.) */
const fadeOut = (flipper: HTMLElement, ms: number) =>
  Promise.all([...flipper.children].map((face) => face.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished.catch(() => {})));

/** where the sleeve floats: Spotify's main view, a little inside it */
function sleeveBox(): Box {
  const main = document.querySelector(MAIN);
  const r = main ? boxOf(main) : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const width = Math.min(r.width - 2 * SLEEVE.gap, SLEEVE.widest);
  return { left: r.left + (r.width - width) / 2, top: r.top + SLEEVE.gap, width, height: r.height - 2 * SLEEVE.gap };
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

/** Said (on window) when a record that turned over into a sleeve is home in its slot again, or won't be. */
export const HOME_LANDED = 'nibify:home-landed';
const landedHome = () => dispatchEvent(new Event(HOME_LANDED));

/** the flight the last cover took: Back to the 2D view flies it home */
let last: { uri: string; page: string; home: string } | null = null;

/** Opens `uri`'s page in Spotify, `from` (a cover, or a name) flying to its place there. Without `from`, or with
 *  less motion asked for, it just opens. */
export async function flyTo(spotify: SpotifyAdapter, uri: string, from?: Element | null): Promise<void> {
  const page = pageOf(uri);
  if (!page) return;
  // its own room (colours and blurred cover) read now, while it turns over, so its page shows in them at once
  const pic = from && (from.matches('img') ? (from as HTMLImageElement) : from.querySelector('img'));
  // (the whole picture's address, not the small copy showing: the page asks for its room by it)
  const image = pic?.srcset ? pic.src : pic?.currentSrc || pic?.getAttribute('src');
  if (image && /^spotify:(album|playlist):/.test(uri)) void warmPage(uri, image);
  const kind: 'cover' | 'name' = from && (from.matches(`img, ${SLOT}`) || from.querySelector('img')) ? 'cover' : 'name';
  if (!from || reduced() || boxOf(from).width === 0 || (kind === 'name' && uri.startsWith('spotify:artist:'))) return spotify.navigate(page);
  if (kind === 'cover' && from.matches(SLOT) && PAGES_IN_SLEEVE.test(page)) return turnOver(spotify, uri, page, from as HTMLElement);

  const targets = LANDING[kind];
  const before = present(targets);
  const clone = cloneOf(from, kind);
  const fromBox = boxOf(clone);
  // up out of its place while Spotify opens the page; its landing spot stays empty until it's there
  const lift = clone.animate(flight(fromBox, fromBox).slice(0, 2).map((f, i) => ({ ...f, offset: i })), { duration: LIFT_MS, fill: 'forwards' });
  if (kind === 'cover' && from.matches(SLOT)) (from as HTMLElement).style.visibility = 'hidden';
  document.body.classList.add(`nib-landing-${kind}`);
  if (kind === 'cover') last = { uri, page, home: spotify.location() };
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
/** pages that float in the sleeve (lib/sleeve.ts), from which ✕ flies the record home */
const IN_SLEEVE = /^\/(album|playlist|artist|user|track|show|episode)\//;

/** A cover off the shelf: it turns over into the sleeve, Spotify's page showing on its back as it lands. The page is
 *  held hidden while it turns (body.nib-flipping), then shown, and the copy lets go. */
async function turnOver(spotify: SpotifyAdapter, uri: string, page: string, slot: HTMLElement): Promise<void> {
  const from = boxOf(slot);
  const flipper = flipperOf(from, pictureOf(slot));
  slot.style.visibility = 'hidden';
  document.body.classList.add('nib-flipping');
  last = { uri, page, home: spotify.location() };
  spotify.navigate(page);
  const to = sleeveBox();
  const turn = flipper.animate(flip(from, to), { duration: FLIP_MS, fill: 'forwards' });
  const showing = showPageOnBack(flipper, turn, from, to);
  await turn.finished.catch(() => {});
  // landed showing the page: the real one is there at once under it, and the record fades off it (both fading at once
  // would let the 2D view show through for a moment)
  const handover = showing();
  document.body.classList.toggle('nib-flip-handover', handover);
  document.body.classList.remove('nib-flipping');
  slot.style.visibility = '';
  await fadeOut(flipper, 260);
  flipper.remove();
  document.body.classList.remove('nib-flip-handover');
}

/** Spotify's page in its sleeve, as it is now: a still copy that turns over and shrinks with the record going home,
 *  so the page you were on goes home with it, rather than the sleeve going blank first. A stand-in main view (the
 *  sleeve's look is the room's rules for Spotify's main view in a sleeve, nibify.css .nib-page-still), the page in it
 *  scrolled as it was; seen but not used (inert, no ids, no uris). Null when there's no page in a sleeve to copy. */
const PAGE_PARTS = "[data-testid='playlist-page'], [data-testid='album-page'], [data-testid='artist-page'], .main-entityHeader-container";
function pageStill(): { el: HTMLElement; width: number; height: number; place: () => void } | null {
  const main = document.querySelector<HTMLElement>(MAIN);
  const page = main && [...main.querySelectorAll<HTMLElement>('.main-view-container')].find((c) => !c.closest('.nib-home-under'));
  if (!main || !page || !document.body.classList.contains('nib-sleeve') || page.querySelector('.acc-page')) return null;
  // (a page, not what Spotify shows while it draws the next one: one of its pages by name, or something of a size)
  if (!page.querySelector(PAGE_PARTS) && page.querySelectorAll('*').length < 60) return null;
  const mainBox = boxOf(main);
  const box = boxOf(page);
  if (!box.width || !box.height) return null;
  const still = main.cloneNode(false) as HTMLElement;
  const scrolled: [HTMLElement, number, number][] = [];
  for (const child of main.children) {
    if (child.classList.contains('nib-home-under')) continue;
    const copy = child.cloneNode(true) as HTMLElement;
    // (a copy starts at the top: where each part was scrolled, put back once it's in)
    const was = [child, ...child.querySelectorAll('*')];
    const now = [copy, ...copy.querySelectorAll('*')];
    was.forEach((el, i) => (el.scrollTop || el.scrollLeft) && scrolled.push([now[i] as HTMLElement, el.scrollTop, el.scrollLeft]));
    for (const el of now) {
      el.removeAttribute('id');
      el.removeAttribute('data-uri');
    }
    for (const img of copy.querySelectorAll('img')) {
      img.removeAttribute('loading');
      img.decoding = 'sync';
    }
    still.appendChild(copy);
  }
  still.removeAttribute('id');
  still.classList.add('nib-page-still');
  still.inert = true;
  Object.assign(still.style, { left: `${mainBox.left - box.left}px`, top: `${mainBox.top - box.top}px`, width: `${mainBox.width}px`, height: `${mainBox.height}px` });
  const el = document.createElement('div');
  el.className = 'nib-flip-page';
  Object.assign(el.style, { width: `${box.width}px`, height: `${box.height}px` });
  el.appendChild(still);
  const place = () => scrolled.forEach(([c, t, l]) => Object.assign(c, { scrollTop: t, scrollLeft: l }));
  return { el, width: box.width, height: box.height, place };
}
/** the page as you leave it, taken just before Back (lib/sleeve.ts): should Spotify swap its page out before the
 *  way home hears of it, the record still carries it */
let held: { still: NonNullable<ReturnType<typeof pageStill>>; at: number } | null = null;
export function holdPage(): void {
  const still = pageStill();
  held = still && { still, at: Date.now() };
}
/** the page still, scaled to cover the record's back at `box`: from its own size down to the cover's, the middle of
 *  its top kept in sight */
const pageOn = (box: Box, page: { width: number; height: number }): Keyframe => {
  const s = Math.max(box.width / page.width, box.height / page.height);
  return { transform: `translate(${(box.width - page.width * s) / 2}px, 0px) scale(${s})` };
};
/** the page still's own steps for the record turning out of its slot (flip(from, to)): the same offsets and easings */
const pageOut = (from: Box, to: Box, page: { width: number; height: number }): Keyframe[] => {
  const steps = flip(from, to);
  return [from, liftOf(from, to), to].map((b, i) => ({ ...pageOn(b, page), offset: steps[i]!.offset, ...(steps[i]!.easing ? { easing: steps[i]!.easing } : {}) }));
};
/** the page still's own steps for the record's way home (flip(aim, to, true)): the same offsets and easings */
const pageHome = (aim: Box, to: Box, page: { width: number; height: number }): Keyframe[] => {
  const steps = flip(aim, to, true);
  return [to, liftOf(aim, to), aim].map((b, i) => ({ ...pageOn(b, page), offset: steps[i]!.offset, ...(steps[i]!.easing ? { easing: steps[i]!.easing } : {}) }));
};

/** Spotify's page on the back of the record turning out of its slot, as soon as Spotify has drawn it (the real one is
 *  held hidden while the record turns): a still copy, turning and growing with the record, taken afresh as Spotify
 *  fills it in, so the record lands showing the page it then hands over to. Returns what stops it, which says
 *  whether the page was shown. */
function showPageOnBack(flipper: HTMLElement, turn: Animation, from: Box, to: Box): () => boolean {
  const back = flipper.lastElementChild as HTMLElement;
  let shown: { el: HTMLElement; anim: Animation } | null = null;
  let changed = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const take = () => {
    timer = null;
    if (!changed) return;
    const page = pageStill();
    if (!page) return;
    changed = false;
    back.appendChild(page.el);
    page.place();
    const anim = page.el.animate(pageOut(from, to, page), { duration: FLIP_MS, fill: 'forwards' });
    anim.currentTime = turn.currentTime;
    // the first one comes in softly (the back may already be facing you); each after it lies over the one before,
    // which then goes
    if (!shown) page.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    shown?.el.remove();
    shown = { el: page.el, anim };
  };
  const watch = new MutationObserver(() => {
    changed = true;
    timer ??= setTimeout(take, shown ? 140 : 0);
  });
  const main = document.querySelector(MAIN);
  if (main) watch.observe(main, { childList: true, subtree: true, characterData: true });
  take();
  return () => {
    watch.disconnect();
    if (timer) clearTimeout(timer);
    return !!shown;
  };
}

/** Back (or Home) to the 2D view from the page a cover flew to: it flies home into its slot. */
export function startFlightsHome(spotify: SpotifyAdapter): Unsubscribe {
  let at = spotify.location();
  return spotify.onNavigate((path) => {
    const was = at;
    at = path;
    const f = last;
    if (!f) return;
    // (on to another page in the sleeve, an artist from the playlist: the record still flies home from there, after)
    // (the view it came out of: not another of the 2D view's pages, an artist's discography)
    const home = path === f.home && path.startsWith(VIEW_PATHS['2d']);
    if (!home && IN_SLEEVE.test(path)) return;
    last = null;
    if (!home || !IN_SLEEVE.test(was) || reduced()) return;
    // the sleeve turns back over to the cover, shrinks and slides into its slot as the 2D view comes back
    const to = sleeveBox();
    const flipper = flipperOf(to, '');
    flipper.style.transform = 'perspective(1800px) rotateY(180deg)';
    // on its back, the page you were on, as you left it (taken now if Spotify hasn't swapped it out yet, else just
    // before Back)
    const fresh = pageStill();
    const page = fresh ?? (held && Date.now() - held.at < 1500 ? held.still : null);
    held = null;
    let pageTurn: Animation | null = null;
    if (page) {
      flipper.lastElementChild!.appendChild(page.el);
      page.place();
      page.el.style.transform = pageOn(to, page).transform as string;
    }
    // its slot: in the still copy of the 2D view lying over the real one as you go home (lib/sleeve.ts), there at once
    // and still, empty where the record came out; else in the real 2D view, once Spotify has drawn it again
    const inCopy = () => document.querySelector<HTMLElement>(`.nib-home-under [data-nib-was="${CSS.escape(f.uri)}"] :is(${SLOT})`);
    const find = () => inCopy() ?? document.querySelector<HTMLElement>(`[data-uri="${CSS.escape(f.uri)}"] :is(${SLOT})`);
    void waitFor(find, WAIT_MS).then(async (found) => {
      // (the real 2D view is still settling, its grid drawn again and its scroll put back: aim where the slot comes to
      // rest; the copy never moves)
      const slot = found && (found.closest('.nib-home-under') ? found : await settled(find));
      if (!slot) {
        await fadeOut(flipper, 200);
        flipper.remove();
        return landedHome();
      }
      (flipper.firstElementChild as HTMLElement).style.backgroundImage = `url("${pictureOf(slot)}")`;
      slot.style.visibility = 'hidden';
      let aim = boxOf(slot);
      const turn = flipper.animate(flip(aim, to, true), { duration: HOME_MS, fill: 'forwards' });
      if (page) pageTurn = page.el.animate(pageHome(aim, to, page), { duration: HOME_MS, fill: 'forwards' });
      // and should it move all the same while the record goes home, it follows it there, never jumping at the end
      let following = true;
      const follow = () => {
        if (!following || !slot.isConnected) return;
        const now = boxOf(slot);
        if (now.left !== aim.left || now.top !== aim.top || now.width !== aim.width) {
          aim = now;
          (turn.effect as KeyframeEffect | null)?.setKeyframes?.(flip(aim, to, true));
          if (page) (pageTurn?.effect as KeyframeEffect | null)?.setKeyframes?.(pageHome(aim, to, page));
        }
        requestAnimationFrame(follow);
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(follow);
      await turn.finished.catch(() => {});
      following = false;
      slot.style.visibility = '';
      flipper.remove();
      landedHome();
    });
  });
}

/** The slot once it has stopped moving: the same box twice in a row, 60 ms apart (a third of a second at most: it
 *  follows the slot anyway, should it still move). Looked for afresh
 *  each time, as the 2D view may draw its cards again; null if it's gone. */
async function settled(find: () => HTMLElement | null): Promise<HTMLElement | null> {
  let el = find();
  let was = el && boxOf(el);
  for (let i = 0; i < 6 && el; i++) {
    await new Promise((r) => setTimeout(r, 60));
    const now = find();
    const box = now && boxOf(now);
    if (now === el && box && was && box.width > 0 && box.left === was.left && box.top === was.top && box.width === was.width && box.height === was.height) return el;
    el = now;
    was = box;
  }
  return el;
}
