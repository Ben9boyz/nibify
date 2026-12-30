// Pictures on a line that may be bad. A browser asks for a picture once: a cover that failed as the network dropped for a
// second stayed an empty square, and the room and the record had no colours, until something else was opened. Here they're
// asked for again: a few times by themselves, and when the network is back.
import type { Unsubscribe } from '../spotify/adapter';
import { coverColours, type Look } from './coverColours';
import { AGAIN_MS, patiently } from './patient';
import { firstLetter, plainSleeve } from './plainSleeve';

/** Nibify's own pictures and the 2D view's; Spotify sees to its own */
const OURS = '.acc-page img, #nibify-full img, img.cover';

/** the letter on the plain sleeve that stands in for it (one of a folder's four is too small for its own) */
const letterOf = (img: HTMLImageElement): string => {
  if (img.dataset.letter !== undefined) return img.dataset.letter;
  const card = img.closest('.mosaic') ? null : img.closest('.acc-card, .acc-tile, .item');
  return firstLetter(card?.querySelector('.acc-name, .acc-tile-name, .name')?.textContent ?? '');
};

const broken = (img: HTMLImageElement) => img.isConnected && img.complete && !img.naturalWidth && !!img.getAttribute('src');

export function startPictures(): Unsubscribe {
  let failed = new Map<HTMLImageElement, number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** @param all the network is back: every one of them, however often it was asked for */
  const again = (all: boolean) => {
    clearTimeout(timer);
    timer = undefined;
    const now = failed;
    failed = new Map();
    for (const [img, times] of now) {
      if (!broken(img)) continue;
      const n = all ? 0 : times;
      failed.set(img, n + 1);
      // (the same address set anew is asked for anew)
      if (n < AGAIN_MS.length) img.setAttribute('src', img.getAttribute('src')!);
    }
  };
  const wait = () => {
    if (timer || !failed.size) return;
    const least = Math.min(...failed.values());
    if (least < AGAIN_MS.length) timer = setTimeout(() => again(false), AGAIN_MS[least]);
  };
  const heard = (e: Event) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.matches(OURS)) return;
    if (!failed.has(img)) failed.set(img, 0);
    // (a plain sleeve in its place: nibify.css)
    img.style.setProperty('--nib-plain', `url("${plainSleeve(letterOf(img))}")`);
    img.dataset.nibFailed = '';
    // (many at once, gone from the page since: not held on to)
    if (failed.size > 300) for (const k of failed.keys()) if (!k.isConnected) failed.delete(k);
    wait();
  };
  const loaded = (e: Event) => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.dataset.nibFailed !== undefined) {
      delete img.dataset.nibFailed;
      img.style.removeProperty('--nib-plain');
      failed.delete(img);
    }
  };
  const back = () => again(true);
  // (a picture's error doesn't bubble, but it passes here on its way down)
  document.addEventListener('error', heard, true);
  document.addEventListener('load', loaded, true);
  window.addEventListener('online', back);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('load', loaded, true);
    document.removeEventListener('error', heard, true);
    window.removeEventListener('online', back);
  };
}

/** A cover's colours for something that shows them as long as it plays: null when they can't be read, and again when
 *  they come after all. */
export function lookFor(url: string, got: (look: Look | null) => void, read: (url: string) => Promise<Look | null> = coverColours): Unsubscribe {
  const reading = patiently(() => read(url).then((l) => l ?? Promise.reject(new Error('no colours to read'))), { got, failed: () => got(null) });
  const back = () => reading.again();
  window.addEventListener('online', back);
  return () => {
    window.removeEventListener('online', back);
    reading.stop();
  };
}
