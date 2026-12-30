// What the pointer rests on for a moment, to read it ahead. Not what it passes over, nor what slides by under a still
// pointer as the page scrolls: down a long playlist that was one artist after another read whole, and on a slow
// computer each cover was there long enough too. What it ends on counts, once the page has stopped.

const DWELL_MS = 90;
/** a page that has scrolled this lately may be scrolling still */
const STILL_MS = 150;

let scrolledAt = -Infinity;
let listening = false;
const onScroll = () => (scrolledAt = performance.now());

/** One thing at a time pointed at: `at` calls `then` if it still is in a moment, `away` when it no longer is. */
export function pointing(): { at(then: () => void): void; away(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    at(then) {
      if (!listening) document.addEventListener('scroll', onScroll, { capture: true, passive: true });
      listening = true;
      clearTimeout(timer);
      const rested = () => {
        const moving = scrolledAt + STILL_MS - performance.now();
        if (moving > 0) timer = setTimeout(rested, moving);
        else then();
      };
      timer = setTimeout(rested, DWELL_MS);
    },
    away: () => clearTimeout(timer),
  };
}

/** What records and artists are pointed at with: from one to the next, the one before is forgotten. */
export const { at: pointedAt, away: pointedAway } = pointing();
