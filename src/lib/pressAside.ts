// The other thread the pressings are drawn on (press.worker.ts). The sums for a large one take up to 0.2 s. Where it can't be,
// null: lib/pressing.ts then does them itself, a little at a time.
import { asideThread } from './aside';
import type { Ask } from './press.worker';
import PressWorker from './press.worker?worker&inline';

type Pixels = Uint8ClampedArray<ArrayBuffer>;
/** the finished picture, or its pixels alone where that thread can't pack one */
export type Aside = Blob | Pixels;
const thread = asideThread<Omit<Ask, 'id'>, Aside>(() => new PressWorker());

/** for the report: whether the records are drawn on that thread here */
export const drawnWhere = (): string => thread.where();

/** A pressing, drawn on the other thread; null when that can't be. */
export const drawnAside = (ask: Omit<Ask, 'id'>): Promise<Aside | null> => thread.ask({ ...ask, colours: [...ask.colours] });
