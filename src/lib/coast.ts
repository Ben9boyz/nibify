// A platter has weight: it takes a moment to come up to speed, and turns on a little as it's stopped.

/** Eases how fast `turn`'s animation runs from what it is now to `to` (1: full speed) over `ms`, then tells. */
export function coast(turn: Element | null | undefined, to: number, ms: number, from?: number, done?: () => void): () => void {
  const spin = turn?.getAnimations?.()[0];
  if (!spin) {
    done?.();
    return () => {};
  }
  const start = from ?? spin.playbackRate;
  const began = performance.now();
  let next = 0;
  const step = () => {
    const t = Math.min(1, (performance.now() - began) / ms);
    // (coming up it's quick at first, as a motor pulls; stopping, it slows evenly)
    const eased = to > start ? 1 - (1 - t) ** 2 : t;
    spin.playbackRate = Math.max(0.001, start + (to - start) * eased);
    if (t < 1) next = requestAnimationFrame(step);
    else done?.();
  };
  step();
  return () => cancelAnimationFrame(next);
}
