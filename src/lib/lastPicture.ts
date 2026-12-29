// A Canvas's last picture, standing in its place once Spotify has taken it away (the song changed), so the turntable, or the
// next Canvas if it's quick, comes in as it fades (playerMode.svelte.ts). Without it there was an empty box, or Spotify's plain cover.

/** as large as it's drawn, and no larger than this */
const WIDEST = 900;
/** how long it stands there whole, and how long it takes to go (nibify.css has the turntable come in at the same time) */
const STANDS_MS = 250;
const GIVES_WAY_MS = 450;

/** what holds the video, right under the cover-or-Canvas area */
const holderOf = (video: HTMLVideoElement, widget: Element): HTMLElement | null => {
  let el: HTMLElement | null = video;
  while (el && el.parentElement !== widget) el = el.parentElement;
  return el;
};

export interface LastPicture {
  /** stands in the area a moment, over whatever is there now, and gives way to it */
  put(widget: Element): void;
  /** fades off it, and is gone */
  leave(ms: number): void;
  readonly there: boolean;
}

/** The video as it is on the page now, Spotify's shades over it and all. Null: none that can be drawn. */
export function lastPicture(video: HTMLVideoElement, widget: Element): LastPicture | null {
  const { videoWidth: w, videoHeight: h } = video;
  const holder = holderOf(video, widget);
  const box = holder?.getBoundingClientRect();
  if (!holder || !box?.width || !w || !h || video.readyState < 2) return null;
  const k = Math.min(1, (box.width * (globalThis.devicePixelRatio || 1)) / w, WIDEST / w);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
  try {
    // (left on the graphics card, where the video is: only ever looked at, never read back)
    const g = canvas.getContext('2d');
    if (!g) return null;
    g.drawImage(video, 0, 0, canvas.width, canvas.height);
  } catch {
    return null;
  }
  const { objectFit, objectPosition } = getComputedStyle(video);
  const [at, from] = [video.getBoundingClientRect(), widget.getBoundingClientRect()];
  const el = document.createElement('div');
  el.className = 'nib-np-last';
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, { left: `${box.left - from.left}px`, top: `${box.top - from.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  Object.assign(canvas.style, { position: 'absolute', left: `${at.left - box.left}px`, top: `${at.top - box.top}px`, width: `${at.width}px`, height: `${at.height}px`, objectFit, objectPosition });
  // (its shades: its own parts again, without the video)
  const copy = holder === video ? null : (holder.cloneNode(true) as HTMLElement);
  copy?.querySelectorAll('video').forEach((v) => v.replaceWith(canvas));
  // (laid out where the video was, whatever holds it: placed by its own box)
  if (copy) {
    Object.assign(copy.style, { position: 'absolute', inset: '0', margin: '0', width: '100%', height: '100%' });
    if (canvas.offsetParent !== copy) Object.assign(canvas.style, { left: '0', top: '0', width: '100%', height: '100%' });
  }
  el.append(copy ?? canvas);
  return {
    put(place) {
      const first = !el.parentElement;
      if (el.parentElement !== place) place.append(el);
      if (first) el.animate?.({ opacity: [1, 0] }, { duration: GIVES_WAY_MS, delay: STANDS_MS, easing: 'ease', fill: 'forwards' });
    },
    leave(ms) {
      const gone = () => el.remove();
      if (!el.isConnected || !el.animate) return gone();
      el.animate({ opacity: [Number(getComputedStyle(el).opacity || 1), 0] }, { duration: ms, easing: 'ease', fill: 'forwards' }).finished.then(gone, gone);
    },
    get there() {
      return el.isConnected;
    },
  };
}
