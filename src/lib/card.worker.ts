// Asks the graphics card for things away from the main thread (lib/live.ts, lib/scenes.ts). Setting a card's context up,
// asking it where a shader's values go, and letting go of it all wait for the driver: on the owner's laptop, whose card also
// draws the window, everything stood still 1.3 s for that as nibify started, and the live background with every wait of Spotify's.
import { brush, paintOnce, type Brush, type Drawing, type Moment, type Once, type Size } from './brush';

/** to a live one, by its number: its canvas first, then these */
export type ToLive =
  | { live: number; canvas: OffscreenCanvas }
  | { live: number; size: Size }
  | { live: number; show: number; what: Drawing; picture: ImageBitmap | null }
  | { live: number; draw: Moment }
  | { live: number; stop: true };
/** …and what it says: this `show` is drawn, or the card can't */
export type FromLive = { live: number; shown?: number; lost?: true };

const at = globalThis as unknown as {
  onmessage: (e: MessageEvent<ToLive | ({ id: number } & Once)>) => void;
  postMessage: (m: unknown) => void;
  requestAnimationFrame?: (then: () => void) => number;
};
const nextFrame = (then: () => void) => (at.requestAnimationFrame ? at.requestAnimationFrame(then) : setTimeout(then, 16));

const brushes = new Map<number, { brush: Brush; next: Moment | null }>();
let waits = false;
/** (the last moment asked for, once a frame: a card that's behind isn't handed more than it can draw) */
function drawAll(): void {
  waits = false;
  for (const b of brushes.values()) {
    if (b.next) b.brush.draw(b.next);
    b.next = null;
  }
}
at.onmessage = async ({ data }) => {
  if (!('live' in data)) {
    const { id, ...what } = data;
    return at.postMessage({ id, done: { url: await paintOnce(what).catch(() => null) } });
  }
  const { live } = data;
  if ('canvas' in data) {
    const made = brush(data.canvas, () => at.postMessage({ live, lost: true }));
    if (made) brushes.set(live, { brush: made, next: null });
    else at.postMessage({ live, lost: true });
    return;
  }
  const mine = brushes.get(live);
  if (!mine) return;
  if ('size' in data) mine.brush.size(data.size);
  else if ('draw' in data) {
    mine.next = data.draw;
    if (!waits) nextFrame(drawAll);
    waits = true;
  } else if ('stop' in data) {
    brushes.delete(live);
    mine.brush.stop();
  } else {
    await mine.brush.show(data.what, data.picture);
    // (a frame later, when it's on its way to the window)
    let told = false;
    const tell = () => told || ((told = true), at.postMessage({ live, shown: data.show }));
    nextFrame(tell);
    setTimeout(tell, 100);
  }
};
