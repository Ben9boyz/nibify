// A song's music video in nibify's full screen: Spotify's very own video, wherever in the window Spotify has it. It can't be
// drawn again as a Canvas is (it may be protected: the copy is black), nor moved (it would stop): it's lifted to the top of
// the window where it stands, and put back down after (nibify.css .nib-film). It carries the sound.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { every } from './beat';
import { timed } from './lag';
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

// ── Spotify's own big view (its panel over the whole main view): it opens it for a video, and leaves it up, its words in it,
// once the video is off. Nibify's full screen is the big view here, so it's put away: back on the page you were on ──
/** is it up: Spotify's main view is hidden for as long */
export const bigViewUp = (): boolean => {
  const main = document.querySelector('.Root__main-view');
  return !!main && getComputedStyle(main).display === 'none';
};
/** Has Spotify show its video in its big view, by the panel's own Expand. False: there's no such button. */
let expanding = false;
export const isExpanding = (): boolean => expanding;
export function toBigView(): boolean {
  const all = [...document.querySelectorAll<HTMLElement>(`${PANEL} button, .main-nowPlayingView-headerButtonWrapper > button`)];
  const b = all.find((b) => /expand|utvid/i.test(b.getAttribute('aria-label') ?? '')) ?? all.filter((b) => b.matches('.main-nowPlayingView-headerButtonWrapper > button')).at(-1);
  if (!b) return false;
  // (nibify's own full screen has that button else: spicetify.ts onFullScreenButton)
  expanding = true;
  try {
    b.click();
  } finally {
    expanding = false;
  }
  return true;
}
/** for the Report: where the last video was shown */
export const filmShown = (where: string): void => void (last = where);
/** …and how long after the press the video was there, and the view it's in; '' as it's pressed */
let took: string[] = [];
export const filmTimed = (what: string): void => void (took = what ? [...took, what] : []);
/** where the videos lie in the window, and what holds them (its lasting names) */
const placeOf = (v: HTMLElement): string => {
  const r = v.getBoundingClientRect();
  const holder = v.closest<HTMLElement>('[class*="Root__"]');
  return ` at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)} in ${[...(holder?.classList ?? [])].find((c) => c.startsWith('Root__')) ?? 'nothing known'}`;
};
const SMALLER = /minimi[sz]e|collapse|exit|shrink|minimer|forminsk|avslutt/i;
/** what may put it away, the likeliest first: the button that says so, else the last of the row the video's switch is in */
function waysOut(): HTMLElement[] {
  const all = spotifys().filter((b) => !b.closest('.Root__now-playing-bar, .Root__globalNav, #global-nav-bar, .Root__nav-bar') && !(b as HTMLButtonElement).disabled);
  const named = all.filter((b) => SMALLER.test(b.getAttribute('aria-label') ?? ''));
  // (the smallest view first, before leaving a whole screen it isn't in)
  named.sort((a, b) => Number(/full ?screen|fullskjerm/i.test(called(a))) - Number(/full ?screen|fullskjerm/i.test(called(b))));
  let row = (songSwitch() ?? filmSwitch() ?? all.find((b) => /switch to video/i.test(called(b))))?.parentElement ?? null;
  while (row && row.querySelectorAll('button').length < 4) row = row.parentElement;
  const last = row ? [...row.querySelectorAll<HTMLElement>('button')].at(-1) : undefined;
  return [...new Set([...named, ...(last ? [last] : [])])];
}
let out = '';
export async function leaveBigView(waitMs = 900): Promise<boolean> {
  if (!bigViewUp()) return true;
  const ways = waysOut();
  for (const b of ways.slice(0, 3)) {
    const by = called(b).slice(0, 40);
    b.click();
    if (await until(() => !bigViewUp(), waitMs)) return (out = `; Spotify's big view put away by "${by}"`), true;
  }
  out = `; Spotify's big view NOT put away (tried: ${ways.map((b) => called(b).slice(0, 30) || '(no name)').join(', ') || 'nothing'}; its buttons: ${spotifys()
    .filter((b) => b.closest('.Root__right-sidebar, .main-nowPlayingView-container'))
    .map((b) => called(b).slice(0, 30))
    .slice(0, 14)
    .join(', ')})`;
  return false;
}
/** Puts it away once a video that was on is over: turned off, or a song without one after it. */
export function startLeavingBigView(spotify: SpotifyAdapter, { everyMs = 400, restMs = 1200 } = {}): Unsubscribe {
  let seen = 0;
  return every(
    timed('after a music video', () => {
      const { track } = spotify.nowPlaying();
      if (filmOn(track?.isVideo)) return void (seen = Date.now());
      // (from one video to the next there's none for a moment)
      if (!seen || Date.now() - seen < restMs || (track?.isVideo && Date.now() - seen < 5000)) return;
      seen = 0;
      void leaveBigView();
    }),
    everyMs,
  );
}

/** for the Report */
let last = '(none yet)';
export const filmReport = (): string => `${last}${took.length ? `, after the press: ${took.join(', ')}` : ''}${ended}${out}; Spotify's switch: ${called(songSwitch() ?? filmSwitch() ?? document.createElement('i')).slice(0, 40) || 'not there'}; videos: ${[...document.querySelectorAll('video')].map((v) => `${v.videoWidth}×${v.videoHeight}${v.muted ? ' silent' : ''}${v.loop ? ' loops' : ''} ${Number.isFinite(v.duration) ? `${Math.round(v.duration)} s` : 'length unknown'}${placeOf(v)}`).join(', ') || 'none'}`;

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
