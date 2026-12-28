// The arrow keys go from cover to cover in the 2D view, and in an artist's discography: Tab stops twice at each.
// Where each is on screen decides, so it's right however many there are to a row, with a drop-down open among them,
// and from one shelf down to the next.

const COVER = ':is(.acc-card, .acc-tile)[tabindex]';
const RELEASE = '.shelf li .open';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
const middle = (b: Box) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });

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

export function startArrows(): () => void {
  const onkeydown = (e: KeyboardEvent) => {
    if (!e.key.startsWith('Arrow') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    const on = e.target instanceof HTMLElement ? e.target : null;
    const kind = on?.matches(COVER) ? COVER : on?.matches(RELEASE) ? RELEASE : null;
    if (!on || !kind) return;
    const within = on.closest(kind === COVER ? '.acc-page' : '.shelf') ?? document;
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
