// The 2D view from the keyboard. Ctrl+F (⌘F) is its search, Down from there the covers it found, Enter the first of them.
// The arrow keys go from cover to cover in the 2D view and in an artist's discography, and from row to row in nibify's
// library: Tab stops twice at each.
// Where each is on screen decides, so it's right however many there are to a row, with a drop-down open among them,
// and from one shelf down to the next.

const COVER = ':is(.acc-card, .acc-tile)[tabindex]';
const RELEASE = '.shelf li .open';
const ROW = '.nib-library-view-host li .open';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
const middle = (b: Box) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });

import { heardKey, onTop } from '../lib/onTop';
/** which of `boxes` an arrow leads to from the one at `at` (-1: none that way). Sideways is the one before or after,
 *  on to the next row; up and down, the nearest in the closest row (covers lie a little askew, so a row is rough). */
export function toward(key: string, at: number, boxes: Box[]): number {
  if (key === 'ArrowRight') return at + 1 < boxes.length ? at + 1 : -1;
  if (key === 'ArrowLeft') return at - 1;
  const way = key === 'ArrowDown' ? 1 : -1;
  const from = middle(boxes[at]!);
  const rough = boxes[at]!.height / 2;
  const off = boxes.map((b) => (middle(b).y - from.y) * way);
  const row = Math.min(...off.filter((d) => d > rough));
  let best = -1;
  boxes.forEach((b, i) => {
    if (off[i]! <= rough || off[i]! > row + rough) return;
    if (best < 0 || Math.abs(middle(b).x - from.x) < Math.abs(middle(boxes[best]!).x - from.x)) best = i;
  });
  return best;
}

export const inSight = (el: HTMLElement) => el.checkVisibility?.() !== false && !el.closest('[inert]');

export function startArrows(): () => void {
  // (an open playlist's own search comes first: parts/AlbumDrop.svelte hears the keys before this does)
  const search = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== 'f' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.defaultPrevented) return;
    if (onTop() || document.querySelector('.nib-pull')) return heardKey('find', 'left alone');
    // (a side of the 2D view with no search of its own: Spotify's, at the top)
    const page = [...document.querySelectorAll('.acc-page')].some((p) => inSight(p as HTMLElement));
    const field =
      [...document.querySelectorAll<HTMLInputElement>('.acc-page .acc-search input')].find(inSight) ??
      (page ? [...document.querySelectorAll<HTMLInputElement>('input[data-testid="search-input"]')].find(inSight) : undefined);
    heardKey('find', field ? (field.dataset.testid ? "Spotify's search" : 'the search') : 'no field here');
    if (!field) return;
    e.preventDefault();
    e.stopPropagation();
    field.focus();
    field.select();
  };
  const down = (e: KeyboardEvent, field: Element) => {
    const first = [...(field.closest('.acc-page')?.querySelectorAll<HTMLElement>(COVER) ?? [])].find(inSight);
    if (!first) return;
    e.preventDefault();
    e.stopPropagation();
    first.focus();
  };
  // (as if pressed on the cover itself, so it opens as covers do, with the keyboard in it)
  const openFirst = (e: KeyboardEvent, field: HTMLInputElement) => {
    if (!field.value.trim() || e.repeat || e.isComposing) return;
    down(e, field);
    const first = document.activeElement;
    if (first !== field) first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  };
  const onkeydown = (e: KeyboardEvent) => {
    search(e);
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.matches('.acc-search input')) return openFirst(e, e.target);
    if (!e.key.startsWith('Arrow') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    const on = e.target instanceof HTMLElement ? e.target : null;
    if (e.key === 'ArrowDown' && on?.matches('.acc-search input')) return down(e, on);
    const kind = on?.matches(COVER) ? COVER : on?.matches(RELEASE) ? RELEASE : on?.matches(ROW) ? ROW : null;
    if (!on || !kind) return;
    // (sideways in a list: into a folder and out of it, parts/LibraryView.svelte)
    if (kind === ROW && /Left|Right/.test(e.key) && on.closest('.lib.list')) return;
    const within = on.closest(kind === COVER ? '.acc-page' : kind === ROW ? 'ul' : '.shelf') ?? document;
    const all = [...within.querySelectorAll<HTMLElement>(kind)].map((el) => ({ el, box: el.getBoundingClientRect() })).filter((c) => c.box.width || c.el === on);
    const to = all[toward(e.key, all.findIndex((c) => c.el === on), all.map((c) => c.box))];
    if (!to) return;
    e.preventDefault();
    e.stopPropagation();
    to.el.focus({ preventScroll: true });
    to.el.scrollIntoView?.({ block: 'nearest' });
  };
  document.addEventListener('keydown', onkeydown, true);
  return () => document.removeEventListener('keydown', onkeydown, true);
}
