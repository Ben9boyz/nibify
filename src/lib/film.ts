// A song's music video in nibify's full screen: Spotify's very own video, wherever in the window Spotify has it. It can't be
// drawn again as a Canvas is (it may be protected: the copy is black), nor moved (it would stop): it's lifted to the top of
// the window where it stands, and put back down after (nibify.css .nib-film). It carries the sound.
import { isCanvas } from './restVideo';

const PANEL = '.Root__right-sidebar';

/** the music video that's on, if one is: a Canvas is short or silent, and Spotify's previews of songs are silent */
export function filmOn(isVideo = false): HTMLVideoElement | null {
  return (
    [...document.querySelectorAll('video')].find(
      (v) =>
        v.readyState >= 2 &&
        v.videoWidth > 0 &&
        !v.error &&
        !isCanvas(v) &&
        !v.closest('#nibify-full, [aria-label="Takanaka"], .main-nowPlayingView-canvasContainer') &&
        (isVideo || (!v.muted && !v.loop && Number.isFinite(v.duration))),
    ) ?? null
  );
}

/** Spotify's own Switch to video, and back: there for songs that have one, in its panel (playerMode.svelte.ts marks its row) */
export const filmSwitch = (): HTMLElement | null => document.querySelector<HTMLElement>(`${PANEL} .nib-np-switch button, ${PANEL} button[aria-label*="video" i]`);

/** for the Report */
let last = '(none yet)';
export const filmReport = (): string => `${last}; Spotify's switch: ${filmSwitch()?.textContent?.trim().slice(0, 30) || filmSwitch()?.getAttribute('aria-label')?.slice(0, 30) || 'not there'}; videos: ${[...document.querySelectorAll('video')].map((v) => `${v.videoWidth}×${v.videoHeight}${v.muted ? ' silent' : ''}${v.loop ? ' loops' : ''} ${Number.isFinite(v.duration) ? `${Math.round(v.duration)} s` : 'length unknown'}`).join(', ') || 'none'}`;

/** Lifts it over everything; what it returns puts it back down. */
export function liftFilm(video: HTMLVideoElement): () => void {
  // (Spotify's views sleep under full screen: what's in one isn't drawn, wherever it lies. lib/fullscreen.ts leaves this one up)
  const views = () => video.closest('[data-nib-behind]')?.classList;
  views()?.remove('nib-asleep');
  let measured: ReturnType<typeof setTimeout> | undefined;
  video.popover = 'manual';
  video.classList.add('nib-film');
  try {
    video.showPopover?.();
    last = `shown, ${video.videoWidth}×${video.videoHeight}`;
    measured = setTimeout(() => {
      const r = video.getBoundingClientRect();
      last += ` at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}${video.paused ? ', paused' : ''}`;
    }, 1000);
  } catch (e) {
    last = `couldn't be lifted: ${(e as Error).name}`;
  }
  return () => {
    clearTimeout(measured);
    try {
      video.hidePopover?.();
    } catch {
      // (Spotify took it away meanwhile)
    }
    video.classList.remove('nib-film');
    video.removeAttribute('popover');
    views()?.add('nib-asleep');
  };
}
