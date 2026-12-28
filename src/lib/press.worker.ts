// Draws a pressing's pixels away from the main thread (lib/pressing.ts asks; this only does the sums).
import { painter, paintRows, type Drawn } from './pressing';
import type { Palette } from './palette';

export interface Ask {
  id: number;
  press: Drawn;
  colours: Palette;
  seed: number;
  size: number;
}
const at = globalThis as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: unknown, move: Transferable[]) => void };
at.onmessage = ({ data: { id, press, colours, seed, size } }) => {
  const pixels = new Uint8ClampedArray(size * size * 4);
  paintRows(pixels, size, painter(press, colours, seed), 0, size);
  at.postMessage({ id, pixels }, [pixels.buffer]);
};
