// Reads a cover's colours: the image is drawn small onto a canvas, and its pixels give the record's palette
// (palette.ts) and the room's tone (ground.ts) in one read.
// Ported from nibify-old (src/renderer/src/lib/coverColours.ts). Spotify's image host (i.scdn.co) allows this
// (Access-Control-Allow-Origin: *), as the 3D shelf already relies on; the old Electron fallback through the main
// process is gone. A cover that can't be read gives null.
import { toneFromPixels, type CoverTone } from './ground';
import { paletteFromPixels, type Palette } from './palette';

const SIZE = 24;

export interface Look {
  palette: Palette | null;
  tone: CoverTone | null;
}

const cache = new Map<string, Promise<Look | null>>();

export const coverPalette = (url: string): Promise<Palette | null> => coverColours(url).then((l) => l?.palette ?? null);
export const coverTone = (url: string): Promise<CoverTone | null> => coverColours(url).then((l) => l?.tone ?? null);

export function coverColours(url: string): Promise<Look | null> {
  const known = cache.get(url);
  if (known) return known;
  const p = read(url);
  cache.set(url, p);
  void p.then((look) => {
    if (!look) cache.delete(url); // try again next time
  });
  // a few dozen covers is plenty to keep; the oldest goes first
  if (cache.size > 64) cache.delete(cache.keys().next().value!);
  return p;
}

function read(url: string): Promise<Look | null> {
  return new Promise((done) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return done(null);
        ctx.drawImage(img, 0, 0, SIZE, SIZE);
        const px = ctx.getImageData(0, 0, SIZE, SIZE).data;
        done({ palette: paletteFromPixels(px), tone: toneFromPixels(px) });
      } catch {
        done(null); // a tainted canvas: the host didn't allow reading it
      }
    };
    img.onerror = () => done(null);
    img.src = url;
  });
}
