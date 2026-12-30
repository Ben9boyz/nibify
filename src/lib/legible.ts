// Spotify's page in the sleeve, made readable in the room it's given, found by what its parts are (their colours and
// where they lie), not by class names, which the owner's Spotify mostly lacks and which change from version to
// version. Two things, which the room's own colour rules for Spotify's variables (nibify.css) don't always reach:
//  - on a light page (the room's, or its own cover's), Spotify's white and pale grey text would be nearly invisible:
//    each is marked `nib-ink` or `nib-muted` and takes the page's ink (nibify.css). Coloured text (the playing song in
//    the accent) and text over a picture (an artist's photo) keep their own.
//  - on any page, Spotify's own coloured wash behind the header and the play-button row (its dark blue, say) is marked
//    `nib-wash` and cleared, so the header lies on the page's own ground.
//  - on a light page, Spotify's small dark grey surfaces (pills, chips) are marked `nib-chip` and turned to glass.

/** a colour as Chromium reports it (`rgb(…)`, `rgba(…)`, `color(srgb …)`), 0–255 and alpha 0–1; null for others */
import { every } from './beat';
import { timed } from './lag';

export function parseColour(s: string): { r: number; g: number; b: number; a: number } | null {
  const rgb = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (rgb) return { r: +rgb[1]!, g: +rgb[2]!, b: +rgb[3]!, a: alpha(rgb[4]) };
  const srgb = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (srgb) return { r: +srgb[1]! * 255, g: +srgb[2]! * 255, b: +srgb[3]! * 255, a: alpha(srgb[4]) };
  return null;
}
const alpha = (v: string | undefined) => (v === undefined ? 1 : v.endsWith('%') ? parseFloat(v) / 100 : +v);

/** What a text colour on a light ground needs: 'ink' for white and near white, 'muted' for a pale grey, null when it
 *  reads already (dark enough), or is coloured (the accent), or isn't there. */
export function inkFor(colour: string): 'ink' | 'muted' | null {
  const c = parseColour(colour);
  if (!c || c.a < 0.2) return null;
  const chroma = (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255;
  if (chroma > 0.18) return null;
  const light = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  if (light > 0.78) return 'ink';
  if (light > 0.5) return 'muted';
  return null;
}

/** Is this a background Spotify painted (a colour, or a gradient), rather than nothing or a picture? */
export function isWash(background: string, image: string): boolean {
  if (/url\(/.test(image)) return false;
  if (/gradient\(/.test(image)) return true;
  const c = parseColour(background);
  return !!c && c.a > 0.05;
}

/** a dark grey (or black) surface, solid enough to read text off */
export function isDarkGrey(colour: string): boolean {
  const c = parseColour(colour);
  if (!c || c.a < 0.5) return false;
  const chroma = (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255;
  return chroma < 0.12 && (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255 < 0.35;
}

const MARKS = ['nib-ink', 'nib-muted', 'nib-wash', 'nib-chip'];
/** how far down the page (its scrolled content) Spotify's header and play-button row reach */
const HEADER_DEPTH = 900;
/** a wash spans most of the page's width */
const WIDE = 0.6;

/** What's been looked at, and what it was then (its classes, the page's lightness): looked at again only if they change */
const seen = new WeakMap<Element, { light: boolean; cls: string | null; style: string | null }>();
const note = (el: Element, light: boolean) => void seen.set(el, { light, cls: el.getAttribute('class'), style: el.getAttribute('style') });
/** the parts of a page that are pictures (images, and backgrounds with one), whatever their size */
const pictured = new WeakMap<Element, Set<Element>>();
const OURS = 'dialog, [role="dialog"], [aria-modal="true"]';

/** the songs, their buttons and links: none of them is the page's own ground */
const NO_WASH = '[role="grid"], [role="row"], button, a';
const washed = (el: Element, pseudo?: string) => {
  const s = getComputedStyle(el, pseudo);
  return isWash(s.backgroundColor ?? '', s.backgroundImage ?? '');
};
/** rows of Spotify's Home that aren't drawn yet, being out of sight (nibify.css): asked anything, all in them would be laid out
 *  after all. The browser says as each wakes, and it's looked at then. */
const asleep = new Set<Element>();
/** for the Report */
export const homeRows = (): string => `${document.querySelectorAll("[data-testid='home-page'] [data-testid='component-shelf']").length}, ${asleep.size} asleep`;
const sleeps = (el: Element) => {
  for (const row of asleep) if (row !== el && row.contains(el)) return true;
  return false;
};
const saysText = (el: Element): boolean => {
  for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === Node.TEXT_NODE && n.nodeValue!.trim()) return true;
  return false;
};
const hasWash = (el: Element) => washed(el) || washed(el, '::before') || washed(el, '::after');
const changed = (el: Element, light: boolean) => {
  const was = seen.get(el);
  return !was || was.light !== light || was.cls !== el.getAttribute('class') || was.style !== el.getAttribute('style');
};

/** A dark page: Spotify's text reads on it as it is, so only its washes are looked for, from the page inwards, and not
 *  inside what's too narrow or too far down to be one: some sixty parts of its Home, not all three thousand. */
function clearWashes(page: HTMLElement): void {
  for (const el of page.querySelectorAll('.nib-ink, .nib-muted, .nib-chip')) el.classList.remove('nib-ink', 'nib-muted', 'nib-chip');
  const box = page.getBoundingClientRect();
  const scroller = page.querySelector('.main-view-container__scroll-node') ?? [...page.querySelectorAll('*')].find((el) => el.scrollTop > 0) ?? null;
  const contentTop = box.top - (scroller?.scrollTop ?? 0);
  const look: Element[] = [];
  const inside = (of: Element) => {
    for (const el of of.children) {
      if (el.matches(`${NO_WASH}, ${OURS}`)) continue;
      const r = el.getBoundingClientRect();
      // (one with no width may only hold others, as `display: contents` does; in a drop-down not laid out yet, all are looked at)
      if (r.width > 0 || !box.width) {
        if (r.width < box.width * WIDE || r.top - contentTop >= HEADER_DEPTH) continue;
        // (over the box, not beside it: a drop-down's sub-menu opens to its side, and keeps its own background)
        if (r.left + r.width / 2 < box.left || r.left + r.width / 2 > box.right) continue;
        if (changed(el, false)) look.push(el);
      }
      if (!asleep.has(el)) inside(el);
    }
  };
  inside(page);
  // (as Spotify has it, without the mark; read everything, then mark)
  for (const el of look) if (el.classList.contains('nib-wash')) el.classList.remove('nib-wash');
  const washes = look.filter(hasWash);
  for (const el of washes) el.classList.add('nib-wash');
  for (const el of look) note(el, false);
}

/**
 * One pass over Spotify's page (the `.main-view-container` in the sleeve): marks what it finds (see above), and takes
 * the marks off again where the page has changed (a row reused for another song, the page turned dark). Cheap when
 * nothing has changed: each part is looked at once.
 */
export function makeLegible(page: HTMLElement, { light }: { light: boolean }): void {
  if (!light) return clearWashes(page);
  // (asked of every part of the page each time, so only what's cheap to ask: its class and style as they were left)
  // (a pop-up Spotify opens over the page, an artist's About, has a background of its own: frosted in nibify.css)
  // (nor the lines an icon is drawn of: it's asked as a whole)
  const popUp = !!page.querySelector(OURS);
  const fresh: Element[] = [];
  for (const el of page.getElementsByTagName('*')) if (!(el instanceof SVGElement && el.tagName !== 'svg') && changed(el, true) && !sleeps(el) && !(popUp && el.closest(OURS))) fresh.push(el);
  if (!fresh.length) return;
  const box = page.getBoundingClientRect();
  const scroller = page.querySelector('.main-view-container__scroll-node') ?? [...page.querySelectorAll('*')].find((el) => el.scrollTop > 0) ?? null;
  const contentTop = box.top - (scroller?.scrollTop ?? 0);
  // pictures on the page (an artist's photo, a cover): text over them keeps Spotify's colours
  const pictures: DOMRect[] = [];
  // (which parts are pictures is asked once of each, their place each time: with every new song the whole page, its
  // thousands of parts, was measured to find them again)
  let known = pictured.get(page);
  if (!known) pictured.set(page, (known = new Set()));
  for (const el of fresh) {
    if (el.tagName === 'IMG' || /url\(/.test(getComputedStyle(el).backgroundImage)) known.add(el);
    else known.delete(el);
  }
  for (const el of known) {
    if (!page.contains(el)) {
      known.delete(el);
      continue;
    }
    const r = el.getBoundingClientRect();
    if (r.width >= 240 && r.height >= 160) pictures.push(r);
  }
  const overPicture = (r: DOMRect) => {
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    return pictures.some((p) => x >= p.left && x <= p.right && y >= p.top && y <= p.bottom);
  };

  // Spotify's own colours, as they are without the marks, then looked at (the cheap questions first: most parts are
  // neither wide near the top nor hold text)
  for (const el of fresh) {
    if (MARKS.some((m) => el.classList.contains(m))) el.classList.remove(...MARKS);
    note(el, light);
  }
  // (read everything first, then mark: a mark put on between reads would have the page laid out again for each)
  const marks: [Element, string][] = [];
  for (const el of fresh) {
    const r = el.getBoundingClientRect();
    const over = r.left + r.width / 2 >= box.left && r.left + r.width / 2 <= box.right;
    const wide = over && r.width >= box.width * WIDE && r.top - contentTop < HEADER_DEPTH && !el.closest(NO_WASH);
    const text = el.tagName === 'svg' || saysText(el);
    const chip = r.width > 0 && r.width < box.width * WIDE && r.height < 80;
    if (!wide && !text && !chip) continue;
    const style = getComputedStyle(el);

    // the wash: wide, near the top of the page, not one of the songs (their rows and the column names keep theirs)
    if (wide && hasWash(el)) marks.push([el, 'nib-wash']);
    // Spotify's small dark grey surfaces (its pills, chips and tags), made for its black ground: glass on a light one
    if (chip && isDarkGrey(style.backgroundColor) && !el.closest('[role="row"]')) marks.push([el, 'nib-chip']);
    // the text: only what holds text or an icon of its own
    if (!text || overPicture(r)) continue;
    const ink = inkFor(style.color);
    if (ink) marks.push([el, `nib-${ink}`]);
  }
  for (const [el, mark] of marks) el.classList.add(mark);
  for (const [el] of marks) note(el, light);
}

/** Takes every mark off (the sleeve closing). */
export function unmarkLegible(root: ParentNode = document): void {
  for (const el of root.querySelectorAll(MARKS.map((m) => `.${m}`).join(', '))) {
    el.classList.remove(...MARKS);
    seen.delete(el);
  }
}

/** Spotify's page in the main view now: not the 2D view's still copy, nor a page held still as it turns over */
export function currentPage(): HTMLElement | null {
  const main = document.querySelector('.Root__main-view');
  if (!main) return null;
  return main.querySelector<HTMLElement>('.main-view-container');
}

/** Is a page light: its own cover's room if it has one (data-nib-page), the room's otherwise */
export const pageIsLight = (page: HTMLElement): boolean =>
  page.dataset.nibPage ? page.dataset.nibPage === 'light' : document.documentElement.dataset.ground === 'light';

/**
 * Keeps every Spotify page readable in the room (makeLegible), whatever page it is: album, playlist and artist pages
 * in the sleeve, and the rest (What's New, search, a show…) on the room itself. Not the 2D view, which is nibify's
 * own, nor the 3D shelf, which draws its own scene. Looked at as Spotify changes the page (new songs scrolling in), at
 * most every `quietMs`, and every `everyMs` in case the room changed under it.
 */
export function startLegible({ ownView, everyMs = 2000, quietMs = 80, scrollQuietMs = 200 }: { ownView: () => boolean; everyMs?: number; quietMs?: number; scrollQuietMs?: number }): () => void {
  let page: HTMLElement | null = null;
  const pass = timed('readable pages', () => {
    const now = ownView() ? null : currentPage();
    if (now && now.querySelector('.acc-page')) return;
    if (page && page !== now) unmarkLegible(page);
    page = now;
    if (page) makeLegible(page, { light: pageIsLight(page) });
  });
  let later: ReturnType<typeof setTimeout> | null = null;
  // (while the page scrolls, the songs Spotify draws as they come up are looked at once it stops: a pass looks at the
  // whole page, which a slow computer feels on every new row)
  let scrolledAt = 0;
  const soon = () => {
    if (later) return;
    const wait = Math.max(quietMs, scrolledAt + scrollQuietMs - Date.now());
    later = setTimeout(() => {
      later = null;
      if (Date.now() - scrolledAt < scrollQuietMs) return soon();
      pass();
    }, wait);
  };
  const onScroll = (e: Event) => {
    if (!(e.target instanceof Element) || !e.target.closest('.Root__main-view')) return;
    scrolledAt = Date.now();
    soon();
  };
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  let woken: ReturnType<typeof setTimeout> | undefined;
  const onSleep = (e: Event) => {
    if (!(e.target instanceof Element)) return;
    if ((e as ContentVisibilityAutoStateChangeEvent).skipped) return void asleep.add(e.target);
    // (well before it's scrolled into sight, so at once, though the page is moving: its white text would come up on a light room)
    if (asleep.delete(e.target)) woken ??= setTimeout(() => ((woken = undefined), pass()), 0);
  };
  document.addEventListener('contentvisibilityautostatechange', onSleep, true);
  const watch = new MutationObserver((changes) => {
    for (const row of asleep) if (!row.isConnected) asleep.delete(row);
    if (changes.some((c) => (c.target as Element).closest?.('.Root__main-view'))) soon();
  });
  watch.observe(document.body, { childList: true, subtree: true });
  // (the room gone from dark to light, or back: at once, before it's drawn, or the old text stood on the new room till the
  // next look, two seconds at most)
  const turned = new MutationObserver(pass);
  turned.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ground'] });
  const timer = every(pass, everyMs);
  // (the first look too: at once, it had Spotify's whole page laid out in the middle of nibify's start)
  soon();
  return () => {
    watch.disconnect();
    turned.disconnect();
    document.removeEventListener('contentvisibilityautostatechange', onSleep, true);
    asleep.clear();
    clearTimeout(woken);
    document.removeEventListener('scroll', onScroll, { capture: true });
    timer();
    if (later) clearTimeout(later);
    unmarkLegible();
  };
}
