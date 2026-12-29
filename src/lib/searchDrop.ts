// What drops down under Spotify's search field (its recent searches, what it finds as you type): marked `nib-search-drop`,
// so nibify.css can lay it on one solid sheet. Its classes are scrambled and it's gone the moment another button is
// pressed (the Report's too), so it's found by where it is: what lies just under the field, while the field is in use.
import { every } from './beat';
import type { Unsubscribe } from '../spotify/adapter';
import { timed } from './lag';
import { boxOf, nameOf } from './pagereport';

const FIELD = '.main-globalNav-searchSection input, .Root__globalNav form input';
/** never it: the page behind, and what's nibify's own */
const NOT_IT = '.Root__main-view, .Root__right-sidebar, .Root__nav-bar, .nib-drop, .nib-pull, [id^="nibify-"]';
const LOOK_MS = 250;

let last = '(not opened yet)';
/** the last one seen, for the Report: its boxes from the outside in, and what each is painted with */
export const searchDropReport = (): string => last;

/** The drop-down under a field, if one is open: of the boxes about as wide as the field that lie there, the tallest. */
export function dropUnder(field: HTMLElement): HTMLElement | null {
  const f = field.getBoundingClientRect();
  if (!f.width) return null;
  const at = document.elementFromPoint(f.left + f.width / 2, f.bottom + 24);
  if (!at || at.closest(NOT_IT)) return null;
  let found: HTMLElement | null = null;
  let tallest = 60;
  const boxes: HTMLElement[] = [];
  for (let el: Element | null = at; el && el !== document.body && !el.contains(field); el = el.parentElement) {
    const r = el.getBoundingClientRect();
    if (r.width > f.width + 160) break;
    boxes.unshift(el as HTMLElement);
    if (r.width < f.width * 0.6 || r.height <= tallest) continue;
    tallest = r.height;
    found = el as HTMLElement;
  }
  if (found && !found.classList.contains('nib-search-drop'))
    last = boxes
      .map((el) => {
        const s = getComputedStyle(el);
        return `${nameOf(el)} ${boxOf(el)} bg ${s.backgroundColor} overflow ${s.overflowY}${el === found ? ' (this one)' : ''}`;
      })
      .join(' > ')
      .slice(0, 1500);
  return found;
}

export function startSearchDrop(): Unsubscribe {
  let field: HTMLElement | null = null;
  let frame = 0;
  let timer: Unsubscribe | null = null;
  let marked: HTMLElement | null = null;
  const look = timed('search drop-down', () => {
    const drop = field && dropUnder(field);
    if (!drop) return;
    // (closing, it fades out as it was: only another one takes the mark from it)
    if (marked !== drop) marked?.classList.remove('nib-search-drop');
    // (the sheets it lies on inside, one shorter than its rows: the whole of it is one now. Asked each time: Spotify draws them
    // again as you type, their marks gone)
    const width = drop.clientWidth * 0.9;
    for (const el of drop.querySelectorAll<HTMLElement>(':scope > div, :scope > div > div, :scope > div > div > div'))
      if (!el.classList.contains('nib-search-in') && el.clientWidth >= width && el.clientHeight > 150) el.classList.add('nib-search-in');
    drop.classList.add('nib-search-drop');
    marked = drop;
  });
  // (looked for once a frame at most, before it's first drawn)
  const watch = new MutationObserver(() => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      look();
    });
  });
  const aside = (on: boolean) => {
    for (const id of ['nibify-dev-report', 'nibify-lag-report']) document.getElementById(id)?.classList.toggle('nib-aside', on);
  };
  const leave = () => {
    field = null;
    watch.disconnect();
    timer?.();
    timer = null;
    cancelAnimationFrame(frame);
    frame = 0;
    aside(false);
  };
  const focused = (e: FocusEvent) => {
    const to = e.target instanceof Element ? e.target.closest<HTMLElement>(FIELD) : null;
    if (!to || to === field) return;
    leave();
    field = to;
    aside(true);
    watch.observe(document.body, { childList: true, subtree: true });
    timer = every(look, LOOK_MS);
    look();
  };
  const blurred = (e: FocusEvent) => {
    if (e.target === field) leave();
  };
  document.addEventListener('focusin', focused);
  document.addEventListener('focusout', blurred);
  return () => {
    leave();
    marked?.classList.remove('nib-search-drop');
    document.removeEventListener('focusin', focused);
    document.removeEventListener('focusout', blurred);
  };
}
