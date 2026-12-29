// Draws a pressing away from the main thread, and packs it as the picture it's kept as (lib/pressing.ts asks). Packed on the
// main one, it was put on the graphics card first and read back from it at once: on the owner's computer the window stood
// still 1.2 s for the card to come to it. Where this thread has no canvas, only the pixels go back.
import { packed, painter, paintRows, splash, type Drawn } from './pressing';
import type { Palette } from './palette';

export interface Ask {
  id: number;
  press: Drawn;
  colours: Palette;
  seed: number;
  size: number;
}
const at = globalThis as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: unknown, move: Transferable[]) => void };
at.onmessage = async ({ data: { id, press, colours, seed, size } }) => {
  const pixels = new Uint8ClampedArray(size * size * 4);
  paintRows(pixels, size, painter(press, colours, seed), 0, size);
  const blob = await (async () => {
    const g = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })!;
    g.putImageData(new ImageData(pixels, size, size), 0, 0);
    if (press === 'splatter') splash(g, size, colours, seed);
    return g.canvas.convertToBlob(packed);
  })().catch(() => null);
  if (blob) at.postMessage({ id, drawn: blob }, []);
  else at.postMessage({ id, drawn: pixels }, [pixels.buffer]);
};
