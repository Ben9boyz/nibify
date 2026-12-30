// A platter has weight: it takes a moment to come up to speed, and turns on a little as it's stopped.
// (Each is one turn laid over the record's own, all of it the graphics card's. The record's own turn given another speed on
// every frame, each time it began anew and waited to be told it had: it stood trembling for the whole second, then leapt off.)

/** once round, at full speed (Vinyl.svelte's `spin`) */
export const TURN_MS = 1800;
const PER_MS = 360 / TURN_MS;
/** how long it goes on at its last speed, or lies still, there to be taken off it: the record's own turn is at the very same place meanwhile */
const TAIL_MS = 400;

interface Coast {
  run: Animation;
  /** where it began, in degrees; its speed then and at its end (1: full speed); how long that takes */
  at: number;
  from: number;
  to: number;
  ms: number;
}
const coasts = new WeakMap<Element, Coast>();

/** how far it has come in `t` ms, in degrees */
export const cameTo = ({ from, to, ms }: Pick<Coast, 'from' | 'to' | 'ms'>, t: number): number => {
  const in_ = Math.min(t, ms);
  return PER_MS * (from * in_ + ((to - from) * in_ * in_) / (2 * ms) + to * Math.max(0, t - ms));
};

/** Has `turn`, whose own animation turns it for good, go evenly from the speed it has now to `to` (1: full speed) over
 *  `ms`, then tells. What it returns has it tell no more; the record coasts on, for the next to take over. */
export function coast(turn: Element | null | undefined, to: number, ms: number, from?: number, done?: () => void): () => void {
  const before = turn ? coasts.get(turn) : undefined;
  const spin = turn?.getAnimations?.().find((a) => a !== before?.run);
  if (!turn || !spin) {
    done?.();
    return () => {};
  }
  // where it is now, and how fast
  const gone = before ? Number(before.run.currentTime ?? 0) : 0;
  const at = before ? before.at + cameTo(before, gone) : ((Number(spin.currentTime ?? 0) % TURN_MS) * 360) / TURN_MS;
  const start = from ?? (before ? before.from + (before.to - before.from) * Math.min(1, gone / before.ms) : spin.playState === 'running' ? 1 : 0);
  const now: Omit<Coast, 'run'> = { at, from: start, to, ms };
  const end = at + cameTo(now, ms);
  // (a speed that changes evenly, as a curve: its slope is the speed)
  const both = start + to || 1;
  const run = turn.animate(
    [
      { transform: `rotate(${at}deg)`, easing: `cubic-bezier(0.3333, ${((2 * start) / both / 3).toFixed(4)}, 0.6667, ${(1 - (2 * to) / both / 3).toFixed(4)})` },
      { transform: `rotate(${end}deg)`, offset: ms / (ms + TAIL_MS) },
      { transform: `rotate(${end + PER_MS * to * TAIL_MS}deg)` },
    ],
    { duration: ms + TAIL_MS, fill: 'forwards' },
  );
  const mine: Coast = { ...now, run };
  coasts.set(turn, mine);
  before?.run.cancel();
  const turnTo = (deg: number) => (spin.currentTime = (((deg % 360) + 360) % 360) / PER_MS);
  const over = () => {
    if (coasts.get(turn) !== mine) return;
    coasts.delete(turn);
    run.cancel();
  };
  // Its own turn is stopped and started from here, and only under this one (told by the style sheet, it was seen where it
  // had no business to be, for a frame or two). Coming up to speed it runs along at where it will be once this has; it's put
  // right half-way too, as it takes a moment to be off.
  const along = () => coasts.get(turn) === mine && turnTo(end + PER_MS * (Number(run.currentTime ?? 0) - ms));
  let half: ReturnType<typeof setTimeout> | undefined;
  if (to > 0) {
    spin.pause();
    const off = () => {
      if (coasts.get(turn) !== mine) return;
      spin.play();
      along();
      half = setTimeout(along, ms / 2);
    };
    if (run.ready) run.ready.then(off, () => {});
    else off();
  }
  const t = setTimeout(() => {
    clearTimeout(half);
    if (to > 0) return done?.(), over();
    if (!done || coasts.get(turn) !== mine) return;
    spin.pause();
    turnTo(end);
    done();
    if (spin.ready) spin.ready.then(over, over);
    else over();
  }, ms + TAIL_MS / 3);
  return () => {
    // (coming up to speed it still has its own turn given back; stopping, the next one takes over from it)
    if (to === 0) clearTimeout(t);
    done = undefined;
  };
}
