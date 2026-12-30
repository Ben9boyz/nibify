// Work too long for one go, done in the window's spare moments, a few ms at a time: `yield` marks where it can be left and
// taken up again.

const MOST_MS = 6;
const LEAST_MS = 2;

/** Runs `steps` to its end; the answer calls the rest off. */
export function inPieces(steps: Iterator<unknown>, done: () => void = () => {}, patience = 1000): () => void {
  let off = false;
  const go = (deadline?: IdleDeadline) => {
    if (off) return;
    const until = performance.now() + Math.min(MOST_MS, Math.max(LEAST_MS, deadline?.timeRemaining() ?? MOST_MS));
    do {
      if (steps.next().done) return done();
    } while (performance.now() < until);
    soon();
  };
  const soon = () => void (typeof requestIdleCallback === 'function' ? requestIdleCallback(go, { timeout: patience }) : setTimeout(go, 50));
  soon();
  return () => void (off = true);
}
