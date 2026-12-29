// One clock for all of nibify that looks in now and then (is this part still in its place, where is the song now). Each
// with a setInterval of its own woke the computer a dozen times a second or more, also with the music paused; here they fall
// on the same moments, the quarter, half and whole seconds, and it's woken once for them all.

interface Beat {
  run(): void;
  ms: number;
  due: number;
}
const beats = new Set<Beat>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** when the timer goes off; Infinity: there's none */
let at = Infinity;

/** the next whole `ms` after now */
const next = (now: number, ms: number) => (Math.floor(now / ms) + 1) * ms;

function set(): void {
  let first = Infinity;
  for (const b of beats) if (b.due < first) first = b.due;
  if (first === at) return;
  clearTimeout(timer);
  at = first;
  if (first < Infinity) timer = setTimeout(beat, Math.max(0, Math.ceil(first - performance.now())));
}

function beat(): void {
  at = Infinity;
  const now = performance.now();
  for (const b of [...beats]) {
    // (stopped by one before it; or a hair early, as timers can be: with the others all the same)
    if (!beats.has(b) || b.due > now + 1) continue;
    b.due = next(Math.max(now, b.due), b.ms);
    try {
      b.run();
    } catch (e) {
      console.error('[nibify]', e);
    }
  }
  set();
}

/** Calls `run` every `ms`, on the same moments as all the others (the first time within `ms`). Gives what stops it. */
export function every(run: () => void, ms: number): () => void {
  const b: Beat = { run, ms, due: next(performance.now(), ms) };
  beats.add(b);
  set();
  return () => {
    beats.delete(b);
    set();
  };
}
