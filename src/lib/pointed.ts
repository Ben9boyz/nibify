// What the pointer rests on for a moment, to read it ahead. Not what it passes over, nor what slides by under a still
// pointer as the page scrolls: down a long playlist that was one artist after another read whole, and on a slow
// computer each cover was there long enough too. What it ends on counts, once the page has stopped.

const DWELL_MS = 90;
/** a page that has scrolled this lately may be scrolling still */
const STILL_MS = 150;

let timer: ReturnType<typeof setTimeout> | undefined;
let scrolledAt = -Infinity;
let listening = false;
const onScroll = () => (scrolledAt = performance.now());

/** Pointed at: `then` is called if it still is in a moment. */
export function pointedAt(then: () => void): void {
  if (!listening) document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  listening = true;
  clearTimeout(timer);
  const rested = () => {
    const moving = scrolledAt + STILL_MS - performance.now();
    if (moving > 0) timer = setTimeout(rested, moving);
    else then();
  };
  timer = setTimeout(rested, DWELL_MS);
}

/** No longer pointed at. */
export const pointedAway = (): void => clearTimeout(timer);
