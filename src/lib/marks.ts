// What nibify's style rules once asked with :has(…), marked on the element instead. A :has on Spotify's main view (or
// on the whole page) has the browser ask again whenever anything inside changes, and Spotify changes something every
// time it loads (a song's row scrolling in, the next song), and then look again at the style of everything under it:
// on the owner's slow computer that froze the window most of the time (the Lag button's comparison). Here they're
// asked once a frame at most, and the mark changes only when the answer does. Read by nibify.css.
//   .Root__main-view.nib-acc          the 2D view is in it (.acc-page)
//   .Root__main-view.nib-theirs       it isn't: a page of Spotify's own is
//   .main-view-container.nib-entity   it holds an album's, a playlist's or an artist's page
//   .main-view-container.nib-acc      it holds the 2D view
//   .nib-filters                      the search page's row of Songs, Albums, Artists…, which stays at the top
import type { Unsubscribe } from '../spotify/adapter';
import { timed } from './lag';

const ENTITY = "[data-testid='playlist-page'], [data-testid='album-page'], [data-testid='artist-page'], .main-entityHeader-container";

/** the parts of Spotify's window that are never in its main view, nor hold it */
const BESIDE = '.Root__right-sidebar, .Root__now-playing-bar, .Root__nav-bar, .Root__top-bar, #nibify-sidebar, #nibify-full, #nibify-settings, #nibify-settings-panel, .nib-pull, .nib-drop';

const mark = (el: Element, name: string, on: boolean) => {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
};

/** Where the search's row of filters stands once it's stuck, and how tall it is: it's painted with the piece of the room
 *  behind it (nibify.css). */
const place = (row: HTMLElement, main: Element) => {
  const at = main.getBoundingClientRect();
  for (const [name, n] of [['--nib-strip-x', at.left], ['--nib-strip-y', at.top], ['--nib-strip-h', row.offsetHeight]] as const) {
    const px = `${Math.round(n)}px`;
    if (row.style.getPropertyValue(name) !== px) row.style.setProperty(name, px);
  }
};

/** watches the marked elements' own classes: React, drawing one again, may set its classes afresh, marks gone */
let classes: MutationObserver | null = null;

/** Marks the main view and its pages as they are now. */
export const refreshMarks = timed('marks', (): void => {
  for (const main of document.querySelectorAll('.Root__main-view')) {
    classes?.observe(main, { attributes: true, attributeFilter: ['class'] });
    // (by class name, which the browser keeps at hand: a search that finds nothing goes through the whole page, and My
    // albums can be thousands of covers)
    const pages = [...main.getElementsByClassName('main-view-container')] as HTMLElement[];
    const ours = main.getElementsByClassName('acc-page').length > 0;
    mark(main, 'nib-acc', ours);
    mark(main, 'nib-theirs', !ours);
    for (const page of pages) {
      classes?.observe(page, { attributes: true, attributeFilter: ['class'] });
      const twoD = page.getElementsByClassName('acc-page').length > 0;
      // (the 2D view has no such page in it: not looked for there)
      mark(page, 'nib-entity', !twoD && !!page.querySelector(ENTITY));
      mark(page, 'nib-acc', twoD);
      // (its class is scrambled: known by the row of filters in it, set in Spotify's page margins)
      const row = twoD ? null : page.querySelector('main .contentSpacing > .search-searchCategory-contentArea')?.parentElement?.parentElement;
      for (const old of [...page.getElementsByClassName('nib-filters')]) if (old !== row) mark(old, 'nib-filters', false);
      if (row) {
        mark(row, 'nib-filters', true);
        place(row as HTMLElement, main);
      }
    }
  }
});

/** Keeps the marks as Spotify draws: looked at again once a frame at most, before the browser shows it. */
export function startMarks(): Unsubscribe {
  let frame = 0;
  const soon = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      refreshMarks();
    });
  };
  // (what changes beside the main view, the time and the words ticking on, marks nothing)
  const watch = new MutationObserver((changes) => {
    if (!frame && changes.some((c) => !(c.target as Element).closest?.(BESIDE))) soon();
  });
  watch.observe(document.body, { childList: true, subtree: true });
  classes = new MutationObserver(soon);
  addEventListener('resize', soon);
  refreshMarks();
  return () => {
    watch.disconnect();
    removeEventListener('resize', soon);
    classes?.disconnect();
    classes = null;
    if (frame) cancelAnimationFrame(frame);
    for (const n of ['nib-acc', 'nib-theirs', 'nib-entity', 'nib-filters']) for (const el of document.querySelectorAll(`.${n}`)) el.classList.remove(n);
  };
}
