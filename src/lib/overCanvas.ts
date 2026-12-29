// The Nibify player's Now Playing panel, while a Canvas plays (playerMode.svelte.ts): the video lies behind the panel's
// name, the song's name and the first cards. What lies over it is white, whatever room it's in: Spotify's own shades over a
// Canvas (its top and foot near black, its middle dimmed) are made for white text, a white video's too. (It was dark text on
// a bright video for a while, told by reading the picture twice a second.) A part that scrolls off the video goes back to
// the room's.
import { heldRoom, HELD_KEYS } from './room.svelte';

const PANEL = '.Root__right-sidebar';
/** cards: a surface of their own, so one lying half off the video takes the video's side whole */
const CARDS = `${PANEL} :is(.nib-np-sections > *, .nib-np-queue section, .nib-np-switch)`;
const TEXTS = `${PANEL} :is(.nib-np-info, .main-nowPlayingView-headerContainerV2, .nib-np-top)`;
const CARD_SHARE = 0.08;
const TEXT_SHARE = 0.5;

export interface OverCanvas {
  /** Colours what lies over the video now. No video: everything back to the room. */
  look(video: HTMLVideoElement | null): void;
  stop(): void;
}

export function overCanvas(): OverCanvas {
  const marked = new Map<HTMLElement, string>();
  let video: HTMLVideoElement | null = null;

  const clear = (el: HTMLElement) => {
    for (const k of HELD_KEYS) el.style.removeProperty(k);
    delete el.dataset.nibOver;
    marked.delete(el);
  };
  const place = () => {
    const box = video?.isConnected ? video.getBoundingClientRect() : null;
    const over = new Set<HTMLElement>();
    if (box?.height) {
      const vars = heldRoom('dark');
      const key = Object.values(vars).join();
      for (const [parts, share] of [[TEXTS, TEXT_SHARE], [CARDS, CARD_SHARE]] as const)
        for (const el of document.querySelectorAll<HTMLElement>(parts)) {
          const r = el.getBoundingClientRect();
          const top = Math.max(r.top, box.top);
          const foot = Math.min(r.bottom, box.bottom);
          if (!r.height || (foot - top) / Math.min(r.height, box.height) < share) continue;
          over.add(el);
          if (marked.get(el) === key && el.dataset.nibOver) continue;
          marked.set(el, key);
          for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
          el.dataset.nibOver = 'dark';
        }
    }
    for (const el of [...marked.keys()]) if (!over.has(el)) clear(el);
  };

  // (what's over the video changes as the panel scrolls)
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
      if (!now && !marked.size) return;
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
