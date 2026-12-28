// The other thread the pressings are drawn on (press.worker.ts), started with the first one asked for. The sums for a
// large one take up to 0.2 s; there, nothing on screen waits for them. Where the window allows no such thread (its
// security rules, an old browser, the tests), or it doesn't answer, null: lib/pressing.ts then does them itself, a
// little at a time.
import type { Ask } from './press.worker';
import PressWorker from './press.worker?worker&inline';

/** no answer in this long: it isn't coming */
const PATIENCE_MS = 4000;

type Pixels = Uint8ClampedArray<ArrayBuffer>;
let thread: Worker | null | undefined;
let asked = 0;
/** why not, where it can't be */
let why = '';
const waiting = new Map<number, (pixels: Pixels | null) => void>();

/** for the report: whether the records are drawn on that thread here */
export const drawnWhere = (): string => (thread === undefined ? 'none yet' : thread ? `on their own thread (${asked})` : `on the main one: ${why}`);

function giveUp(reason: string): void {
  why = reason;
  thread?.terminate();
  thread = null;
  for (const done of [...waiting.values()]) done(null);
}

function start(): Worker | null {
  try {
    if (typeof Worker !== 'function') return ((why = 'no such threads here'), null);
    const w: Worker = new PressWorker();
    w.onmessage = (e: MessageEvent<{ id: number; pixels: Pixels }>) => waiting.get(e.data.id)?.(e.data.pixels);
    w.onerror = () => giveUp('it could not start');
    return w;
  } catch (e) {
    why = String(e).slice(0, 120);
    return null;
  }
}

/** A pressing's pixels (RGBA), drawn on the other thread; null when that can't be. */
export function drawnAside(ask: Omit<Ask, 'id'>): Promise<Pixels | null> {
  if (thread === undefined) thread = start();
  const w = thread;
  if (!w) return Promise.resolve(null);
  const id = ++asked;
  return new Promise((resolve) => {
    const late = setTimeout(() => giveUp('it never answered'), PATIENCE_MS);
    waiting.set(id, (pixels) => {
      clearTimeout(late);
      waiting.delete(id);
      resolve(pixels);
    });
    w.postMessage({ id, ...ask, colours: [...ask.colours] });
  });
}
