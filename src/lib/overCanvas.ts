// The Nibify player's Now Playing panel, while a Canvas plays (playerMode.svelte.ts): the video lies behind the panel's
// name, the song's name and the first cards, and is often dark in a light room or bright in a dark one. So what lies
// over it is coloured by what is really behind it, not by the room: the video's own picture is read, tiny, twice a
// second, with Spotify's shades over it, and each part over it gets light or dark text (data-nib-over, and the
// room's colours held that way). A part that scrolls off the video goes back to the room's.
import { heldRoom, HELD_KEYS } from './room.svelte';

type Scheme = 'light' | 'dark';
/** how bright the video is, from its top (0) to its foot (1); null when it can't be told */
export type Brightness = (from: number, to: number) => number | null;

const PANEL = '.Root__right-sidebar';
/** cards: a surface of their own, so one lying half off the video takes the video's side whole */
const CARDS = `${PANEL} :is(.nib-np-sections > *, .nib-np-queue section, .nib-np-switch)`;
const TEXTS = `${PANEL} :is(.nib-np-info, .main-nowPlayingView-headerContainerV2, .nib-np-top)`;
const CARD_SHARE = 0.08;
const TEXT_SHARE = 0.5;
/** The video's foot melts into the room (nibify.css, the mask on canvasVisualEnhancement): whole this far from its end, gone from there */
const WHOLE = 345;
const GONE = 218;
/** a dark room, which is what a playing Canvas has round it (src/lib/room.svelte.ts) */
const ROOM = 0.03;
/** dark text from this brightness up, and light again only under the lower one: no flicker about the line */
const BRIGHT = 0.32;
const DIM = 0.24;

/** Light or dark text over this brightness. Untold: light text, which Spotify's own shades over a Canvas are made for. */
export function sideOf(brightness: number | null, was?: string): Scheme {
  if (brightness === null) return 'dark';
  return brightness > (was === 'light' ? DIM : BRIGHT) ? 'light' : 'dark';
}

const COLS = 8;
const ROWS = 32;

/** One of Spotify's shades, painted over the sample as it lies over the video. False: one that can't be read. */
function shade(g: CanvasRenderingContext2D, el: Element): boolean {
  const s = getComputedStyle(el);
  const alpha = Number(s.opacity);
  if (s.display === 'none' || s.visibility === 'hidden' || !alpha) return true;
  g.globalAlpha = alpha;
  g.fillStyle = s.backgroundColor;
  g.fillRect(0, 0, COLS, ROWS);
  if (s.backgroundImage === 'none') return true;
  const inside = /^linear-gradient\((.*)\)$/s.exec(s.backgroundImage)?.[1];
  const parts = inside?.split(/,(?![^(]*\))/).map((p) => p.trim()) ?? [];
  const way = /^(to |[\d.-]+deg)/.test(parts[0] ?? '') ? parts.shift()! : 'to bottom';
  const down = way === 'to bottom' || way === '180deg';
  if (!inside || (!down && way !== 'to top' && way !== '0deg')) return false;
  const stops = parts.map((p) => /^(.*?\)|#\w+|\w+)(?:\s+([\d.]+)%)?$/.exec(p));
  if (stops.some((m) => !m)) return false;
  const line = g.createLinearGradient(0, down ? 0 : ROWS, 0, down ? ROWS : 0);
  stops.forEach((m, i) => line.addColorStop(Math.min(1, m![2] ? Number(m![2]) / 100 : i / Math.max(1, stops.length - 1)), m![1]!));
  g.fillStyle = line;
  g.fillRect(0, 0, COLS, ROWS);
  return true;
}

const linear = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Reads the video as it looks on the page now; `before` steadies it against a single flash. */
export function readVideo(video: HTMLVideoElement, g: CanvasRenderingContext2D | null, before: number[] | null): number[] | null {
  const { videoWidth: w, videoHeight: h } = video;
  const box = video.getBoundingClientRect();
  if (!g || !w || !h || !box.width || !box.height || video.readyState < 2) return null;
  try {
    // (cut to its box from the middle, as it's shown)
    const k = Math.min(w / box.width, h / box.height);
    const [sw, sh] = [box.width * k, box.height * k];
    g.globalAlpha = 1;
    g.drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, COLS, ROWS);
    const all = video.closest('.main-nowPlayingView-canvasContainer, .nib-np-widget');
    for (const el of all?.querySelectorAll('div') ?? []) if (!el.contains(video) && !el.closest('.nib-np-deck-host, .nib-np-last') && !shade(g, el)) return null;
    const px = g.getImageData(0, 0, COLS, ROWS).data;
    return Array.from({ length: ROWS }, (_, row) => {
      let sum = 0;
      for (let i = row * COLS * 4; i < (row + 1) * COLS * 4; i += 4) sum += 0.2126 * linear(px[i]!) + 0.7152 * linear(px[i + 1]!) + 0.0722 * linear(px[i + 2]!);
      const seen = Math.min(1, Math.max(0, (box.height * (1 - (row + 0.5) / ROWS) - GONE) / (WHOLE - GONE)));
      const now = (sum / COLS) * seen + ROOM * (1 - seen);
      return before ? before[row]! * 0.5 + now * 0.5 : now;
    });
  } catch {
    return null; // (a picture the browser won't let be read)
  }
}

export interface OverCanvas {
  /** Looks at the video again, and colours what lies over it. No video: everything back to the room. */
  look(video: HTMLVideoElement | null): void;
  stop(): void;
}

export function overCanvas(brightnessOf?: (video: HTMLVideoElement) => Brightness): OverCanvas {
  const marked = new Map<HTMLElement, string>();
  let g: CanvasRenderingContext2D | null | undefined;
  let rows: number[] | null = null;
  let src = '';
  let video: HTMLVideoElement | null = null;

  const clear = (el: HTMLElement) => {
    for (const k of HELD_KEYS) el.style.removeProperty(k);
    delete el.dataset.nibOver;
    marked.delete(el);
  };
  const behind: Brightness = (from, to) => {
    if (!rows) return null;
    const some = rows.slice(Math.min(ROWS - 1, Math.floor(from * ROWS)), Math.max(1, Math.ceil(to * ROWS)));
    return some.reduce((a, b) => a + b, 0) / some.length;
  };

  const place = () => {
    const box = video?.isConnected ? video.getBoundingClientRect() : null;
    const over = new Set<HTMLElement>();
    if (box?.height) {
      const bright = brightnessOf?.(video!) ?? behind;
      for (const [parts, share] of [[TEXTS, TEXT_SHARE], [CARDS, CARD_SHARE]] as const)
        for (const el of document.querySelectorAll<HTMLElement>(parts)) {
          const r = el.getBoundingClientRect();
          const top = Math.max(r.top, box.top);
          const foot = Math.min(r.bottom, box.bottom);
          if (!r.height || (foot - top) / Math.min(r.height, box.height) < share) continue;
          over.add(el);
          const scheme = sideOf(bright((top - box.top) / box.height, (foot - box.top) / box.height), el.dataset.nibOver);
          const vars = heldRoom(scheme);
          const key = scheme + Object.values(vars).join();
          if (marked.get(el) === key && el.dataset.nibOver === scheme) continue;
          marked.set(el, key);
          for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
          el.dataset.nibOver = scheme;
        }
    }
    for (const el of [...marked.keys()]) if (!over.has(el)) clear(el);
  };

  // (what's over the video changes as the panel scrolls; the picture itself is only read on the tick)
  let frame = 0;
  const onScroll = (e: Event) => {
    if (!video || frame || !(e.target instanceof Element) || !e.target.closest(PANEL)) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      place();
    });
  };
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });

  return {
    look(now) {
      video = now;
      if (!now) {
        rows = null;
        if (marked.size) place();
        return;
      }
      if (!brightnessOf) {
        if (g === undefined) g = Object.assign(document.createElement('canvas'), { width: COLS, height: ROWS }).getContext('2d', { willReadFrequently: true });
        if (src !== now.currentSrc) rows = null;
        src = now.currentSrc;
        rows = readVideo(now, g, rows);
      }
      place();
    },
    stop() {
      document.removeEventListener('scroll', onScroll, { capture: true });
      cancelAnimationFrame(frame);
      video = null;
      for (const el of [...marked.keys()]) clear(el);
    },
  };
}
