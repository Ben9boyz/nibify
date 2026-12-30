// Blurs and tones a cover for the room behind, away from the main thread (lib/grade.ts asks). A clear one is 900 × 900, read
// back and toned dot by dot for a dark room and for a light one: the window stood still some 0.1 s for it at every new song.
import { gradedHere, type Blur } from './grade';

export interface Ask {
  id: number;
  cover: ImageBitmap;
  how: Blur;
}
const at = globalThis as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: unknown) => void };
at.onmessage = async ({ data: { id, cover, how } }) => {
  const done = await gradedHere(cover, how);
  cover.close();
  at.postMessage({ id, done });
};
