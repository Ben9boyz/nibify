// The playing cover as the room's background, toned for the room it lies behind: a dark one has its bright parts brought
// down and a light one its dark parts up, the middle left as it is, so the text over it reads without the room's colour
// having to cover it (a white cover in a dark room, or a black one in a light room, was mostly veil). Each is drawn once,
// blurred as much as Settings says, and handed over as a picture.
import { extremes } from './ground';

/** how much the cover is blurred behind the room: as it always was, less, or next to nothing */
export type Blur = 'deep' | 'light' | 'clear';
export const BLURS: readonly Blur[] = ['deep', 'light', 'clear'];

/** the picture's size, its blur in its own pixels, and how much colour it's given back: the more of a cover runs together,
 *  the greyer it comes out */
const HOW: Record<Blur, { size: number; blur: number; colour: number }> = { deep: { size: 160, blur: 12, colour: 2 }, light: { size: 400, blur: 13, colour: 1.6 }, clear: { size: 900, blur: 2.5, colour: 1.25 } };
/** white comes down to this in a dark room, and black up to as far from white in a light one */
const MOST = 0.5;

export interface Graded {
  /** a data: URL */
  picture: string;
  /** its lightest and darkest, #rrggbb */
  shows: [string, string] | null;
}
export type Both = Record<'dark' | 'light', Graded>;

/** how much a part this bright (0 to 1) keeps, for a dark room: all of it when it's dark, less and less the brighter */
const keeps = Array.from({ length: 256 }, (_, i) => 1 / (1 + (1 / MOST - 1) * (i / 255) ** 1.5));

/** Tones a picture's pixels (RGBA) for a dark or a light room. */
export function toned(data: Uint8ClampedArray, scheme: 'dark' | 'light'): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  const light = scheme === 'light';
  for (let i = 0; i + 3 < data.length; i += 4) {
    const [r, g, b] = light ? [255 - data[i]!, 255 - data[i + 1]!, 255 - data[i + 2]!] : [data[i]!, data[i + 1]!, data[i + 2]!];
    // (by its strongest channel in part, so a strong red or yellow is brought down too)
    const k = keeps[Math.min(255, Math.round(0.5 * Math.max(r, g, b) + 0.5 * (0.2126 * r + 0.7152 * g + 0.0722 * b)))]!;
    out[i] = light ? 255 - r * k : r * k;
    out[i + 1] = light ? 255 - g * k : g * k;
    out[i + 2] = light ? 255 - b * k : b * k;
    out[i + 3] = 255;
  }
  return out;
}

/** (packed as a picture away from the main thread, which `toDataURL` would hold meanwhile) */
export async function packed(canvas: HTMLCanvasElement | OffscreenCanvas, quality = 0.88): Promise<string | null> {
  const blob = 'toBlob' in canvas ? await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', quality)) : await canvas.convertToBlob({ type: 'image/webp', quality });
  if (!blob) return null;
  return new Promise<string | null>((done) => {
    const file = new FileReader();
    file.onload = () => done(String(file.result));
    file.onerror = () => done(null);
    file.readAsDataURL(blob);
  });
}

/** a square to draw on, whichever thread this is */
// (kept off the graphics card: read back from there, the window stands still until the card gets to it)
function square(size: number): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size });
  return canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
}

/** A loaded cover, blurred and toned for both rooms, on this very thread (lib/gradeAside.ts asks another). Null where it can't be made. */
export async function gradedHere(img: CanvasImageSource, how: Blur): Promise<Both | null> {
  try {
    const { size, blur, colour } = HOW[how];
    const ctx = square(size);
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = `blur(${blur}px) saturate(${colour})`;
    // (drawn a little larger, so the blur doesn't fade at the edges)
    const over = blur * 2;
    ctx.drawImage(img, -over, -over, size + 2 * over, size + 2 * over);
    const px = ctx.getImageData(0, 0, size, size).data;
    // (what text may lie on: read off a small copy)
    const sctx = square(48);
    if (!sctx) return null;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(ctx.canvas, 0, 0, 48, 48);
    const few = sctx.getImageData(0, 0, 48, 48).data;
    const one = async (scheme: 'dark' | 'light'): Promise<Graded | null> => {
      const tctx = square(size);
      if (!tctx) return null;
      const data = tctx.createImageData(size, size);
      data.data.set(toned(px, scheme));
      tctx.putImageData(data, 0, 0);
      const picture = await packed(tctx.canvas);
      return picture ? { picture, shows: extremes(toned(few, scheme)) } : null;
    };
    const [dark, light] = await Promise.all([one('dark'), one('light')]);
    return dark && light ? { dark, light } : null;
  } catch {
    return null;
  }
}
