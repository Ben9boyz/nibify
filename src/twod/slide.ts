// The covers under a drop-down slide out of its way as it opens and back as it closes, rather than jump: where each
// was is noted, the page changes, and each is moved from there to where it now is. Only those in sight, and only by
// moving them (`translate`, beside the cards' own tilt), which costs next to nothing to draw.
import { settings } from '../lib/settings.svelte';

const MS = 420;
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** at most this many move (a screenful or two) */
const MOST = 80;

const still = () => settings.lite || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** `slide(grid)` notes where the grid's cards are; what it returns, called once the page has changed, moves them. `skip`:
 *  the grid's child that isn't a card. */
export function slider(skip: () => Element | null): (grid: Element) => () => void {
  let running: Animation[] = [];
  return (grid) => {
    if (still()) return () => {};
    const inSight = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight;
    const was = new Map<Element, DOMRect>();
    const drop = skip();
    for (const card of grid.children) if (card !== drop) was.set(card, card.getBoundingClientRect());
    return () => {
      // (any still on their way were noted where they had got to)
      for (const a of running) a.cancel();
      running = [];
      const moves: [Element, number][] = [];
      for (const [card, from] of was) {
        if (!card.isConnected || moves.length >= MOST) continue;
        const to = card.getBoundingClientRect();
        const by = from.top - to.top;
        if (Math.abs(by) > 1 && (inSight(from) || inSight(to))) moves.push([card, by]);
      }
      running = moves.map(([card, by]) => card.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: MS, easing: EASE }));
    };
  };
}
