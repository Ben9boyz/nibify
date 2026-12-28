// What nibify's style rules once asked with :has(…), marked on the element instead. A :has on Spotify's main view (or
// on the whole page) has the browser ask again whenever anything inside changes, and Spotify changes something every
// time it loads (a song's row scrolling in, the next song), and then look again at the style of everything under it:
// on the owner's slow computer that froze the window most of the time (the Lag button's comparison). Here they're
// asked once a frame at most, and the mark changes only when the answer does. Read by nibify.css.
//   .Root__main-view.nib-acc          the 2D view is in it (.acc-page)
//   .Root__main-view.nib-home-under-on the 2D view's still copy lies under the page (> .nib-home-under)
//   .Root__main-view.nib-cover-page   a page in it wears its own blurred cover (--nib-page-cover)
//   .main-view-container.nib-entity   it holds an album's, a playlist's or an artist's page
//   .main-view-container.nib-acc      it holds the 2D view
import type { Unsubscribe } from '../spotify/adapter';
import { timed } from './lag';

const ENTITY = "[data-testid='playlist-page'], [data-testid='album-page'], [data-testid='artist-page'], .main-entityHeader-container";

/** the parts of Spotify's window that are never in its main view, nor hold it */
const BESIDE = '.Root__right-sidebar, .Root__now-playing-bar, .Root__nav-bar, .Root__top-bar, #nibify-sidebar, #nibify-full, #nibify-settings';

const mark = (el: Element, name: string, on: boolean) => {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
};

/** watches the marked elements' own classes: React, drawing one again, may set its classes afresh, marks gone */
let classes: MutationObserver | null = null;

/** Marks the main view and its pages as they are now. */
export const refreshMarks = timed('marks', (): void => {
  for (const main of document.querySelectorAll('.Root__main-view')) {
    classes?.observe(main, { attributes: true, attributeFilter: ['class'] });
    mark(main, 'nib-acc', !!main.querySelector('.acc-page'));
    mark(main, 'nib-home-under-on', !!main.querySelector(':scope > .nib-home-under'));
    mark(main, 'nib-cover-page', !!main.querySelector(".main-view-container[style*='--nib-page-cover']"));
    for (const page of main.querySelectorAll('.main-view-container')) {
      classes?.observe(page, { attributes: true, attributeFilter: ['class'] });
      mark(page, 'nib-entity', !!page.querySelector(ENTITY));
      mark(page, 'nib-acc', !!page.querySelector('.acc-page'));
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
  refreshMarks();
  return () => {
    watch.disconnect();
    classes?.disconnect();
    classes = null;
    if (frame) cancelAnimationFrame(frame);
    for (const n of ['nib-acc', 'nib-home-under-on', 'nib-cover-page', 'nib-entity']) for (const el of document.querySelectorAll(`.${n}`)) el.classList.remove(n);
  };
}
