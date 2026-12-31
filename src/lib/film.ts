// A song's music video in nibify's full screen: Spotify's very own video, wherever in the window Spotify has it. It can't be
// drawn again as a Canvas is (it may be protected: the copy is black), nor moved (it would stop): it's lifted to the top of
// the window where it stands, and put back down after (nibify.css .nib-film). It carries the sound.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { every } from './beat';
import { timed } from './lag';
import { videoOf } from './lock';
import { isCanvas } from './restVideo';
import { say } from './say';
import { wholeClosed } from './whole';

const PANEL = '.Root__right-sidebar';
/** Spotify's own big view, over its main view */
const BIG = '.Root__cinema-view';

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
  [...document.querySelectorAll<HTMLElement>(`${PANEL} .nib-np-switch button, :is(${PANEL}, ${BIG}) button[aria-label*="video" i]`)].find((b) => !b.closest('.nib-np-film') && !BACK.test(called(b))) ??
  // (in its whole screen, wherever that has it)
  (document.fullscreenElement ? spotifys().find((b) => /switch to (the )?(music )?video/i.test(called(b))) : null) ??
  null;
/** Presses it, brought out first where it's only there under the mouse. False: there's none. */
export async function pressFilm(): Promise<boolean> {
  let to = filmSwitch();
  if (!to) {
    stir();
    await until(() => !!(to = filmSwitch()), 800);
  }
  to?.click();
  return !!to;
}
/** … and its way back to the song alone, wherever in the window it has that */
export const songSwitch = (): HTMLElement | null => spotifys().find((b) => BACK.test(called(b))) ?? null;

/** Spotify's own way back to the song was pressed, with a video on: `then`, once Spotify has had the press itself */
export function onSongSwitch(then: () => void): Unsubscribe {
  const press = (e: Event) => {
    const b = (e.target as Element | null)?.closest?.('button');
    if (!b || b.closest('#nibify-full, .film, .nib-np-film') || !(BACK.test(called(b)) || b.closest('.nib-np-switch')) || !filmOn(true)) return;
    setTimeout(then);
  };
  document.addEventListener('click', press, true);
  return () => document.removeEventListener('click', press, true);
}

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
  let own = songSwitch() ?? filmSwitch();
  if (!own && (bigViewUp() || document.fullscreenElement)) {
    stir();
    await until(() => !!(own = songSwitch() ?? filmSwitch()), 500);
  }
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
  turned(`NOT done (${own ? `"${called(own as HTMLElement).slice(0, 30)}" pressed` : 'no switch'}; Spotify's buttons: ${spotifys().map(called).filter((t) => /video|audio|switch/i.test(t)).slice(0, 6).join(', ') || 'none about it'})`);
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
  if (!main) return false;
  const hidden = () => getComputedStyle(main).display === 'none';
  if (!document.body.classList.contains(BACK_AT_ONCE)) {
    const is = hidden();
    if (is) nameBigView(main);
    looked = -LOOK_MS;
    return is;
  }
  // (the page is shown all the same, by nibify: looked at without that, now and then, as that has the whole page styled twice)
  // (gone is gone: only 'still up' is remembered)
  if (performance.now() - looked < LOOK_MS) return true;
  document.body.classList.remove(BACK_AT_ONCE);
  const is = hidden();
  document.body.classList.add(BACK_AT_ONCE);
  looked = is ? performance.now() : -LOOK_MS;
  return is;
};
/** Its name isn't there in every Spotify (1.3.13 on the owner's Mac hasn't it, it seems): then it's the largest thing beside
 *  the hidden main view that isn't one of Spotify's others, and it's given the name, for the styles and all here to know it. */
function nameBigView(main: Element): void {
  if (document.querySelector(BIG)) return;
  const size = (el: Element) => ((r) => r.width * r.height)(el.getBoundingClientRect());
  const beside = [...(main.parentElement?.children ?? [])].filter((el) => el !== main && !/(^| )(Root__|nib)|^nib/.test(`${el.className} ${el.id}`));
  const [view] = beside.sort((a, b) => size(b) - size(a));
  const found = view && size(view) > (innerWidth * innerHeight) / 4;
  if (found) view.classList.add(BIG.slice(1));
  known = found ? 'by its place' : `NOT, beside the page: ${[...(main.parentElement?.children ?? [])].map((el) => `${el.tagName.toLowerCase()}.${[...el.classList][0] ?? ''} ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`).slice(0, 12).join(', ')}`;
}
let known = 'by its name';
/** for the Report */
export const bigViewKnown = (): string => known;
/** on `body`: your page is shown, and Spotify's big view isn't, whatever Spotify makes of them (nibify.css) */
export const BACK_AT_ONCE = 'nib-back';
const LOOK_MS = 500;
let looked = -LOOK_MS;
/** Has Spotify show its video in its big view, by the panel's own Expand. False: there's no such button. */
let expanding = false;
export const isExpanding = (): boolean => expanding;
export function toBigView(): boolean {
  const all = [...document.querySelectorAll<HTMLElement>(`${PANEL} button, .main-nowPlayingView-headerButtonWrapper > button`)];
  const b = all.find((b) => /expand|utvid/i.test(b.getAttribute('aria-label') ?? '') && !WHOLE.test(called(b))) ?? all.filter((b) => b.matches('.main-nowPlayingView-headerButtonWrapper > button')).at(-1);
  if (!b) return false;
  asSpotifys(() => b.click());
  return true;
}
/** Presses a button of Spotify's that is nibify's own full screen's else (spicetify.ts onFullScreenButton) */
export function asSpotifys(press: () => void): void {
  expanding = true;
  try {
    press();
  } finally {
    expanding = false;
  }
}
/** the video has most of the window: in whatever view of Spotify's, it's the big one */
export const fills = (v: Element): boolean => {
  const r = v.getBoundingClientRect();
  return r.width >= innerWidth * 0.6 && r.height >= innerHeight * 0.5;
};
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
/** into Spotify's own whole screen: the way out of nothing (pressed as the last button left, it left the window there, the
 *  page hidden: the owner's Report) */
const WHOLE = /full ?-?screen|fullskjerm/i;
const LEAVES = /exit|leave|avslutt|lukk/i;
const SMALLER = /minimi[sz]e|collapse|exit|shrink|minimer|forminsk|avslutt/i;
/** what may put it away, the likeliest first: the button that says so, else the last of the row the video's switch is in */
function waysOut(): HTMLElement[] {
  const all = spotifys().filter((b) => !b.closest('.Root__now-playing-bar, .Root__globalNav, #global-nav-bar, .Root__nav-bar') && !(b as HTMLButtonElement).disabled && (!(WHOLE.test(called(b)) || b.dataset.testid === 'fullscreen-mode-button') || LEAVES.test(called(b))));
  const named = all.filter((b) => SMALLER.test(b.getAttribute('aria-label') ?? ''));
  // (the smallest view first, before leaving a whole screen it isn't in)
  named.sort((a, b) => Number(WHOLE.test(called(a))) - Number(WHOLE.test(called(b))));
  let row = (songSwitch() ?? filmSwitch() ?? all.find((b) => /switch to video/i.test(called(b))))?.parentElement ?? null;
  while (row && row.querySelectorAll('button').length < 4) row = row.parentElement;
  const last = row ? [...row.querySelectorAll<HTMLElement>('button')].at(-1) : undefined;
  return [...new Set([...named, ...(last ? [last] : [])])];
}
/** its buttons are only there while the mouse moves over it */
export function stir(): void {
  const view = document.querySelector(BIG) ?? document.fullscreenElement;
  if (!view) return;
  const r = view.getBoundingClientRect();
  const at = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  for (const el of [view, view.querySelector('video, img, button')?.parentElement])
    for (const type of ['mouseover', 'mousemove']) el?.dispatchEvent(new MouseEvent(type, at));
}
let out = '';
let going: Promise<boolean> | null = null;
/** Puts it away: by its own button; with none, by going to the page you're on, which closes it as any page opened does. */
export const leaveBigView = (waitMs = 900, spotify?: SpotifyAdapter): Promise<boolean> => (going ??= leave(waitMs, spotify).finally(() => (going = null)));
async function leave(waitMs: number, spotify?: SpotifyAdapter): Promise<boolean> {
  if (!bigViewUp()) return true;
  const by = (how: string): true => ((out = `; Spotify's big view put away by ${how}`), true);
  const away = () => !bigViewUp();
  if (!waysOut().length) {
    stir();
    await until(() => away() || waysOut().length > 0, waitMs / 2);
    if (away()) return by('itself');
  }
  const ways = waysOut();
  for (const b of ways.slice(0, 3)) {
    const name = called(b).slice(0, 40);
    b.click();
    if (await until(away, waitMs)) return by(`"${name}"`);
  }
  if (spotify) {
    const here = spotify.location();
    spotify.replace(here);
    if (await until(away, waitMs)) return by('its page');
    spotify.navigate(here === '/' ? '/search' : '/');
    const did = await until(away, waitMs);
    spotify.replace(here);
    if (did) return by('another page');
  }
  out = `; Spotify's big view NOT put away (tried: ${ways.map((b) => called(b).slice(0, 30) || '(no name)').join(', ') || 'nothing'}; its buttons: ${spotifys()
    .filter((b) => b.closest(`${PANEL}, ${BIG}, .main-nowPlayingView-container`))
    .map((b) => called(b).slice(0, 30))
    .slice(0, 14)
    .join(', ')})`;
  return false;
}
/** each of the ways to put it away gets so long: Spotify stands still for 0.5 to 0.9 s at a time meanwhile */
const PUT_AWAY_MS = 2500;
/** … and the view is waited for no longer than this, once your page is back */
const LINGERS_MS = 1500;
let putting = 0;
/** Your page is there again at once, by nibify's own doing, and Spotify's big view gone from sight; Spotify is had to put it
 *  away behind that, `once` something is over. (Waited for, it was 2.6 s of nothing but the room's colour, in the owner's Report) */
export async function pageAtOnce(spotify: SpotifyAdapter, once?: Promise<unknown>): Promise<void> {
  const began = performance.now();
  const mine = ++putting;
  document.body.classList.add(BACK_AT_ONCE);
  await once;
  if (mine !== putting) return;
  const did = await leaveBigView(PUT_AWAY_MS, spotify);
  // (Spotify has your page back before the view itself is gone: it would be seen for a moment)
  if (did) await until(() => !document.querySelector(`${BIG} > *`), LINGERS_MS);
  if (mine === putting) document.body.classList.remove(BACK_AT_ONCE);
  wholeClosed(`; closing: your page at once, the big view ${did ? 'put away' : 'NOT put away'} after ${Math.round(performance.now() - began)} ms; that view known ${bigViewKnown()}`);
}
/** the page needn't be shown so any more: the turntable is up again, or full screen is no more */
export const letGo = (): void => (putting++, document.body.classList.remove(BACK_AT_ONCE));
/** Puts it away once a video that was on is over: turned off, or a song without one after it. Under nibify's full screen it
 *  stays: there and back is Spotify's switch alone then, with no view to open and close
 *  each time (it's put away as full screen closes, lib/fullscreen.ts). */
export function startLeavingBigView(spotify: SpotifyAdapter, { everyMs = 400, restMs = 1200, tries = 2 } = {}): Unsubscribe {
  let seen = 0;
  let left = 0;
  // (its own switch pressed, the turntable closed: your page at once, not its lyrics and cover over the whole window first)
  const pressed = onSongSwitch(() => {
    if (!document.body.matches('.nib-full, .nib-watch') && bigViewUp()) void pageAtOnce(spotify, until(() => !filmOn(spotify.nowPlaying().track?.isVideo), 3000));
  });
  const off = every(
    timed('after a music video', () => {
      const { track } = spotify.nowPlaying();
      if (filmOn(track?.isVideo)) return void ((seen = Date.now()), (left = tries));
      // (from one video to the next there's none for a moment)
      if (!seen || going || document.body.classList.contains(BACK_AT_ONCE) || document.fullscreenElement || Date.now() - seen < restMs || (track?.isVideo && Date.now() - seen < 5000)) return;
      if (bigViewUp() && document.body.classList.contains('nib-full')) return;
      if (!bigViewUp() || --left < 0) return void (seen = 0);
      void leaveBigView(undefined, spotify).then((did) => did && (seen = 0));
    }),
    everyMs,
  );
  return () => (pressed(), off());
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
