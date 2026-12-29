// Reads a cover's colours: the image is drawn small onto a canvas, and its pixels give the record's palette
// (palette.ts) and the room's tone (ground.ts) in one read.
// Ported from nibify-old (src/renderer/src/lib/coverColours.ts). Spotify's image host (i.scdn.co) allows this
// (Access-Control-Allow-Origin: *), as the 3D shelf already relies on; the old Electron fallback through the main
// process is gone. A cover that can't be read gives null.
// The same read also gives the cover blurred, as a picture (`blur`, a data: URL): the room's background, behind
// everything (nibify.css --nib-paint veils it in the room's colour). A canvas can blur and fade one picture where CSS can't blur
// one background layer, so it is made here once per cover.
import { extremes, softened, toneFromPixels, type CoverTone } from './ground';
import { coverHttps, midCover, pictureOf } from './imageUrl';
import { paletteFromPixels, type Palette } from './palette';

const SIZE = 24;
/** the blurred cover's size, its blur and how much of it shows: all of it, the background itself (the room's own
 *  colour veils it a little, in nibify.css) */
const BLUR_SIZE = 120;
const BLUR_PX = 12;
const BLUR_ALPHA = 1;

export interface Look {
  palette: Palette | null;
  tone: CoverTone | null;
  /** the cover blurred, a data: URL (null where it can't be made) */
  blur?: string | null;
  /** the lightest and darkest of that blurred cover, #rrggbb: what the room's text may lie over */
  shows?: [string, string] | null;
}

/** (packed as a picture away from the main thread, which `toDataURL` would hold meanwhile) */
async function blurOf(img: HTMLImageElement): Promise<string | null> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = BLUR_SIZE;
    canvas.height = BLUR_SIZE;
    // (kept off the graphics card: read back from there, the window stands still until the card gets to it)
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.filter = `blur(${BLUR_PX}px) saturate(1.3)`;
    ctx.globalAlpha = BLUR_ALPHA;
    // (drawn a little larger, so the blur doesn't fade at the edges)
    const over = BLUR_PX * 2;
    ctx.drawImage(img, -over, -over, BLUR_SIZE + 2 * over, BLUR_SIZE + 2 * over);
    const packed = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.8));
    if (!packed) return null;
    return await new Promise<string | null>((done) => {
      const file = new FileReader();
      file.onload = () => done(String(file.result));
      file.onerror = () => done(null);
      file.readAsDataURL(packed);
    });
  } catch {
    return null;
  }
}

/** how coloured (0–1, max − min of its channels) the record's colour must be to be the room's accent too */
const RECORD_ACCENT = 0.2;

/** The room's accent follows the record's own colour (the vinyl's, palette[1]: the cover's most common colours, the
 *  saturated counting for more) when that is clearly a colour, so the progress bar, the buttons and the playing
 *  album's outline match the record turning in the sidebar. A grey record leaves the cover's own accent. */
export function accentOfRecord(tone: CoverTone | null, palette: Palette): CoverTone | null {
  if (!tone) return null;
  const v = [1, 3, 5].map((i) => parseInt(palette[1].slice(i, i + 2), 16));
  return (Math.max(...v) - Math.min(...v)) / 255 >= RECORD_ACCENT ? { ...tone, accent: palette[1] } : tone;
}

/** (by what the picture is: another size of the same cover is a shade off, and the record would be drawn again in it) */
const cache = new Map<string, Promise<Look | null>>();
/** the record's colours alone, there before the blurred cover is made */
const dyes = new WeakMap<Promise<Look | null>, Promise<Look | null>>();
/** A cover's colours for its record: all but the blurred picture, without waiting for that. */
export const coverDyes = (url: string): Promise<Look | null> => {
  const whole = coverColours(url);
  return dyes.get(whole) ?? whole;
};

export const coverPalette = (url: string): Promise<Palette | null> => coverColours(url).then((l) => l?.palette ?? null);
export const coverTone = (url: string): Promise<CoverTone | null> => coverColours(url).then((l) => l?.tone ?? null);

/** the last cover read, for the report: where from (its host and the kind of picture, never which), and whether it could be */
let last = '(none yet)';
export const colourReport = (): string => last;

export function coverColours(given: string): Promise<Look | null> {
  // (Spotify's own address of it shows, but its dots may not be looked at: every record with an uploaded cover was grey)
  const url = coverHttps(given) ?? given;
  const picture = pictureOf(url);
  const known = cache.get(picture);
  if (known) return known;
  // (24 dots of it are looked at, and a small blurred one made: the whole picture was fetched and unpacked for that)
  const mid = midCover(url);
  let early: (look: Look | null) => void = () => {};
  const soon = new Promise<Look | null>((done) => (early = done));
  const p = mid && mid !== url ? read(mid, early).then((look) => look ?? read(url, early)) : read(url, early);
  dyes.set(p, soon);
  void p.then(early);
  cache.set(picture, p);
  void p.then((look) => {
    const kind = /^https:\/\/([^/]+)\/(?:image\/)?([0-9a-z]{12})?/i.exec(url);
    last = `${kind?.[1] ?? url.split(':')[0]}${kind?.[2] ? ` ${kind[2]}…` : ''}, ${look ? 'read' : 'could not be read'}`;
    if (!look) cache.delete(picture); // try again next time
  });
  // a few dozen covers is plenty to keep; the oldest goes first
  if (cache.size > 64) cache.delete(cache.keys().next().value!);
  return p;
}

function read(url: string, early: (look: Look) => void): Promise<Look | null> {
  return new Promise((done) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = async () => {
      try {
        // (unpacked on the browser's own threads: drawn before that, it was unpacked on this one)
        await img.decode?.().catch(() => {});
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return done(null);
        ctx.drawImage(img, 0, 0, SIZE, SIZE);
        const px = ctx.getImageData(0, 0, SIZE, SIZE).data;
        const palette = paletteFromPixels(px);
        const look: Look = { palette, tone: accentOfRecord(toneFromPixels(px), palette), shows: extremes(softened(px, SIZE)) };
        early(look);
        done({ ...look, blur: await blurOf(img) });
      } catch {
        done(null); // a tainted canvas: the host didn't allow reading it
      }
    };
    img.onerror = () => done(null);
    img.src = url;
  });
}
