// A song's music video in nibify's full screen: Spotify's very own video, wherever in the window Spotify has it. It can't be
// drawn again as a Canvas is (it may be protected: the copy is black), nor moved (it would stop): it's lifted to the top of
// the window where it stands, and put back down after (nibify.css .nib-film). It carries the sound.
import type { SpotifyAdapter } from '../spotify/adapter';
import { videoOf } from './lock';
import { isCanvas } from './restVideo';
import { say } from './say';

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

const called = (b: Element) => `${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`.trim();
const BACK = /(switch|back|return) to (the )?(audio|song|music)\b|turn off (the )?video|audio only/i;
const spotifys = () => [...document.querySelectorAll<HTMLElement>('button')].filter((b) => !b.closest('#nibify-full, .film, .nib-np-film'));
/** Spotify's own Switch to video: there for songs that have one, in its panel (playerMode.svelte.ts marks its row) */
export const filmSwitch = (): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(`${PANEL} .nib-np-switch button, ${PANEL} button[aria-label*="video" i]`)].find((b) => !b.closest('.nib-np-film') && !BACK.test(called(b))) ?? null;
/** … and its way back to the song alone, wherever in the window it has that */
export const songSwitch = (): HTMLElement | null => spotifys().find((b) => BACK.test(called(b))) ?? null;

const until = async (is: () => boolean, ms: number): Promise<boolean> => {
  for (const end = Date.now() + ms; !is(); await new Promise((r) => setTimeout(r, 60))) if (Date.now() > end) return false;
  return true;
};

/** The video off, only the song again, from where it was: Spotify's own switch when it's there and does it; else the song
 *  the video stands for is played from what's playing (to Spotify a music video is a song of its own). */
export async function turnFilmOff(spotify: SpotifyAdapter, waitMs = 2500): Promise<boolean> {
  const { track, contextUri, positionMs } = spotify.nowPlaying();
  if (!track) return false;
  const is = () => spotify.nowPlaying().track;
  const off = () => is()?.uri !== track.uri || !filmOn(is()?.isVideo);
  // (its row in the panel, whatever it's called there in this language)
  const own = songSwitch() ?? filmSwitch();
  if (own) {
    own.click();
    if (await until(off, waitMs)) return turned(`Spotify's switch "${called(own).slice(0, 30)}"`);
  }
  for (const from of new Set([contextUri, track.album.uri])) {
    if (!from || !/^spotify:(album|playlist):/.test(from)) continue;
    const songs = await (from.startsWith('spotify:album:') ? spotify.album(from) : spotify.playlist(from)).then((a) => a.songs).catch(() => []);
    const song = videoOf(songs, { ...track, isVideo: true }, new Map());
    if (!song) continue;
    await spotify.playAlbum(from, song).catch(() => {});
    if (!(await until(() => is()?.uri === song, waitMs))) continue;
    // (the start of a video isn't always the song's: near enough, and never past its end)
    if (positionMs > 3000 && positionMs < (is()?.durationMs ?? 0) - 5000) spotify.seek(positionMs);
    return turned('its song played instead');
  }
  turned(`NOT done (${own ? `"${called(own).slice(0, 30)}" pressed` : 'no switch'}; Spotify's buttons: ${spotifys().map(called).filter((t) => /video|audio|switch/i.test(t)).slice(0, 6).join(', ') || 'none about it'})`);
  say('Spotify kept the video on. The next song plays without it.');
  return false;
}
let ended = '';
const turned = (how: string): true => ((ended = `; turned off: ${how}`), true);

/** for the Report */
let last = '(none yet)';
export const filmReport = (): string => `${last}${ended}; Spotify's switch: ${called(songSwitch() ?? filmSwitch() ?? document.createElement('i')).slice(0, 40) || 'not there'}; videos: ${[...document.querySelectorAll('video')].map((v) => `${v.videoWidth}×${v.videoHeight}${v.muted ? ' silent' : ''}${v.loop ? ' loops' : ''} ${Number.isFinite(v.duration) ? `${Math.round(v.duration)} s` : 'length unknown'}`).join(', ') || 'none'}`;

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
