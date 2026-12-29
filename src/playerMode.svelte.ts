// Where the player is (Tune the room → Player), kept as the setting says:
//  - the Nibify sidebar (as before): Spotify's bottom bar hidden, the sidebar over Spotify's right panel (panel.ts)
//  - original Spotify: the bar shows (body.nib-bar), nibify's record turns in place of its album art, the 2D/3D
//    switch and ⚙ sit in the top bar, and the right panel is Spotify's own
//  - modified Spotify (#13): as original, with Spotify's Now Playing panel made nibify's (body.nib-modified): the
//    room's colours and nibify's order of its sections (nibify.css), the full-screen turntable at its top, and its
//    Lyrics preview's words drawn as full screen draws them. Spotify's Canvas video stays mounted under the turntable
//    (the 3D TV corner reads it); while one plays and the setting lets it, it shows instead (body.nib-np-video).
import { every } from './lib/beat';
import { mount, unmount, untrack } from 'svelte';
import { overCanvas } from './lib/overCanvas';
import { createPlayer } from './lib/player.svelte';
import { startSeekTime } from './lib/seekTime';
import { settings } from './lib/settings.svelte';
import BarRecord from './parts/BarRecord.svelte';
import BarTools from './parts/BarTools.svelte';
import NowPlayingDeck from './parts/NowPlayingDeck.svelte';
import NowPlayingWords from './parts/NowPlayingWords.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepBeforeOrFirst, keepInside } from './spotify/keep';
import { keepInRightPanel } from './spotify/panel';
import { timed } from './lib/lag';
import { startRestVideo } from './lib/restVideo';

const BAR = '.Root__now-playing-bar, footer[data-testid="now-playing-bar"]';
/** the bar's album art: Spicetify's class first, else the cover button Spotify marks */
const COVER = [`:is(${BAR}) .main-nowPlayingWidget-coverArt`, `:is(${BAR}) [data-testid="cover-art-button"]`];
const coverSpot = () => document.querySelector(COVER[0]!) ?? document.querySelector(COVER[1]!);
/** Spotify's Lyrics button (hidden by the theme, nibify.css): the turntable and the lock take its place (#17) */
const lyricsButton = () => document.querySelector(`:is(${BAR}) [data-testid="lyrics-button"]`);
/** the bar's right-hand controls, for a bar with no Lyrics button */
const extraControls = () => document.querySelector(`:is(${BAR}) .main-nowPlayingBar-extraControls`) ?? document.querySelector(`:is(${BAR}) [data-testid="extra-controls"]`);

/** Spotify's Now Playing panel: its cover-or-Canvas area at the top, its Lyrics preview, and the Canvas video */
const NOW_PLAYING = '.Root__right-sidebar';
const WIDGET = `${NOW_PLAYING} .nib-np-widget`;
const LYRICS = `${NOW_PLAYING} [data-testid="lyrics-npv-section"]`;

/** Marks the panel's parts with nibify's own classes, for the theme and the parts to find. Spicetify's readable class
 *  names (main-nowPlayingView-…) are there on Windows but not on the Mac (the owner's Mac Report: the same Spotify
 *  1.3.13, its hashed names only), so each part is found by its place, from what both have: the cover slot's test id
 *  and the Lyrics preview's. The cover-or-Canvas area (nib-np-widget) and the panel holding it (nib-np-panel); the
 *  song's column (nib-np-column) with its title row (nib-np-info), the sections' wrapper (nib-np-sections) and what
 *  follows it, the queue (nib-np-queue); the Lyrics preview's heading (nib-np-head). */
export function markNowPlaying(): Element | null {
  const side = document.querySelector(NOW_PLAYING);
  if (!side) return null;
  const mark = (el: Element | null | undefined, cls: string) => el && !el.classList.contains(cls) && el.classList.add(cls);
  const lyrics = side.querySelector('[data-testid="lyrics-npv-section"]');
  const sections = lyrics?.parentElement;
  const column = sections?.parentElement;
  // the cover-or-Canvas area: Spicetify's class; else the cover slot's parent; else (a Canvas playing, the Mac Report:
  // the slot gives way to the video) the panel's other child, beside the song's column
  let widget = side.querySelector('.main-nowPlayingView-nowPlayingWidget') ?? side.querySelector('[data-testid="cover-art-slot"]')?.parentElement ?? null;
  if (!widget) {
    const panel = column?.parentElement ?? side.querySelector('.nib-np-panel');
    widget = panel ? ([...panel.children].find((k) => k !== column && !k.classList.contains('nib-np-column') && k.querySelector('video, img')) ?? null) : null;
  }
  mark(widget, 'nib-np-widget');
  // (and as an attribute, which React leaves alone where it rewrites the class: what the theme goes by)
  if (widget && widget.getAttribute('data-nib-np') !== 'widget') {
    for (const old of side.querySelectorAll('[data-nib-np]')) old.removeAttribute('data-nib-np');
    widget.setAttribute('data-nib-np', 'widget');
  }
  mark(widget?.parentElement, 'nib-np-panel');
  // (the panel's own head, what's playing from, over the top of it all)
  const view = side.querySelector('aside')?.firstElementChild;
  if (widget && view) mark([...view.children].find((k) => !k.contains(widget) && !k.contains(column ?? null) && k.querySelector('a, button')), 'nib-np-top');
  mark(lyrics?.firstElementChild?.querySelector('h2') ? lyrics.firstElementChild : null, 'nib-np-head');
  if (sections && column && column !== widget?.parentElement) {
    mark(sections, 'nib-np-sections');
    mark(column, 'nib-np-column');
    const kids = [...column.children];
    const at = kids.indexOf(sections);
    // the title row: the song's name, just before the sections; what comes before it is Spotify's Switch to video row
    const info = column.querySelector(':scope > .main-nowPlayingView-contextItemInfo') ?? kids.slice(0, at).reverse().find((k) => k.querySelector('a, .main-trackInfo-overlay'));
    mark(info, 'nib-np-info');
    if (info) for (const k of kids.slice(0, kids.indexOf(info))) mark(k, 'nib-np-switch');
    for (const k of kids.slice(at + 1)) mark(k, 'nib-np-queue');
  }
  return widget ?? null;
}

/** Is a Canvas video playing in Spotify's Now Playing panel (a song with none has no video, or one with nothing in
 *  it; one that failed to load counts as none)? Read from its src, not currentSrc, which outlives a removed src. */
export function canvasPlaying(): boolean {
  const video = markNowPlaying()?.querySelector<HTMLVideoElement>('video');
  return !!video && !video.error && !!(video.getAttribute('src') || video.querySelector('source[src]'));
}

/** a Canvas following another is given this long to show, before the turntable comes back meanwhile */
const NEXT_CANVAS_MS = 300;
const GLIDE = { duration: 520, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' };

/** The turntable and the Canvas change places: they fade across each other (nibify.css), and the song's name and all
 *  that's under it glide to where they now belong, from wherever they are just then. */
function changePlaces(shows: boolean): void {
  const column = document.querySelector<HTMLElement>(`${NOW_PLAYING} .nib-np-column`);
  const glides = column?.animate && !document.hidden && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const from = glides ? column.getBoundingClientRect().top : 0;
  if (glides) for (const a of column.getAnimations?.() ?? []) if (a.id === 'nib-glide') a.cancel();
  document.body.classList.toggle('nib-np-video', shows);
  if (!glides) return;
  const by = from - column.getBoundingClientRect().top;
  if (Math.abs(by) > 0.5) column.animate({ transform: [`translateY(${by}px)`, 'none'] }, { ...GLIDE, id: 'nib-glide' });
}

/** modified Spotify's own parts in Spotify's Now Playing panel, kept there as React redraws it */
function startModified(spotify: SpotifyAdapter, everyMs: number): Unsubscribe {
  const player = createPlayer(spotify, 250);
  const stops = [
    { Part: NowPlayingDeck, cls: 'nib-np-deck-host', spot: WIDGET, first: true },
    { Part: NowPlayingWords, cls: 'nib-np-words-host', spot: LYRICS, first: false },
  ].map(({ Part, cls, spot, first }) => {
    const host = document.createElement('div');
    host.className = cls;
    // (inside React's own cover area and lyrics card: a press on the sleeve or a line is nibify's, not theirs too.
    // The part is mounted a level in, so Svelte's own handlers, on its root, act before the press is stopped here.)
    for (const type of ['click', 'pointerdown', 'mousedown'] as const) host.addEventListener(type, (e) => e.stopPropagation());
    const root = host.appendChild(document.createElement('div'));
    const app = mount(Part, { target: root, props: { spotify, player } });
    const stop = keepInside(host, () => (markNowPlaying(), document.querySelector(spot)), { first, everyMs });
    return () => {
      stop();
      void unmount(app);
    };
  });
  // the Canvas or the turntable: read on a light timer (Spotify swaps its video as songs change), never as a
  // dependency of the mode itself
  const over = overCanvas();
  const body = document.body.classList;
  // the video shown, and what it plays: till it has a picture there's only an empty box (the owner's screenshot), so the
  // turntable stays until then. Once shown it stays, whatever it says of itself: a loop starting over has none for a moment
  let shown: { el: HTMLVideoElement; src: string } | null = null;
  let waits: ReturnType<typeof setTimeout> | undefined;
  let waited = false;
  const video = () =>
    untrack(() => {
      const el = settings.canvasVideo && canvasPlaying() ? markNowPlaying()!.querySelector('video')! : null;
      const src = el ? el.currentSrc || el.src : '';
      if (el && (el.readyState >= 2 || (shown?.el === el && shown.src === src))) shown = { el, src };
      else {
        // (the next song's Canvas, on its way: not the turntable in between, unless it takes a while)
        if (el && shown && !waited) {
          body.add('nib-np-wait');
          waits ??= setTimeout(() => {
            waits = undefined;
            waited = true;
            video();
          }, NEXT_CANVAS_MS);
          return;
        }
        shown = null;
      }
      clearTimeout(waits);
      waits = undefined;
      waited = false;
      body.remove('nib-np-wait');
      const shows = !!shown;
      if (body.contains('nib-np-video') !== shows) changePlaces(shows);
      // (its text coloured by the video behind it; nobody sees it in a hidden window or under full screen)
      if (!document.hidden && !document.body.classList.contains('nib-full')) over.look(shows ? (markNowPlaying()?.querySelector('video') ?? null) : null);
    });
  video();
  const timer = every(timed('player: video', video), everyMs);
  // (and the moment a video there has a picture, or starts on another)
  const onVideo = (e: Event) => e.target instanceof HTMLVideoElement && e.target.closest(NOW_PLAYING) && video();
  const said = ['loadstart', 'loadeddata', 'error'] as const;
  for (const type of said) document.addEventListener(type, onVideo, true);
  return () => {
    timer();
    clearTimeout(waits);
    for (const type of said) document.removeEventListener(type, onVideo, true);
    over.stop();
    stops.forEach((stop) => stop());
    player.stop();
    body.remove('nib-np-video', 'nib-np-wait');
  };
}

export interface PlayerModeOptions {
  /** the sidebar's host */
  sidebar: HTMLElement;
  openPanel: () => void;
  everyMs?: number;
}

function startBar(spotify: SpotifyAdapter, everyMs: number, modified: boolean): Unsubscribe {
  document.body.classList.add('nib-bar');
  document.body.classList.toggle('nib-modified', modified);
  const parts = [
    { Part: BarRecord, cls: 'nib-bar-record-host', find: coverSpot, first: false },
  ].map(({ Part, cls, find, first }) => {
    const host = document.createElement('span');
    host.className = cls;
    const app = mount(Part, { target: host, props: { spotify } });
    const stop = keepInside(host, find, { first, everyMs });
    return () => {
      stop();
      void unmount(app);
    };
  });
  // the turntable (into nibify's full screen) and the lock beside it, where Spotify's Lyrics button was
  const tools = document.createElement('span');
  tools.className = 'nib-bar-tools';
  const toolsApp = mount(BarTools, { target: tools });
  const keepTools = keepBeforeOrFirst(tools, lyricsButton, extraControls, { everyMs });
  parts.push(() => {
    keepTools();
    void unmount(toolsApp);
  });
  parts.push(startSeekTime(spotify));
  // (the speaker's icon, off or not: nibify.css draws it)
  const speaker = () => {
    const bar = document.querySelector<HTMLElement>(`:is(${BAR}) .main-nowPlayingBar-volumeBar`);
    if (!bar) return;
    const { volume, muted } = spotify.nowPlaying();
    const is = muted || !volume ? 'off' : 'on';
    if (bar.dataset.nibVol !== is) bar.dataset.nibVol = is;
  };
  speaker();
  const offSpeaker = every(timed('player: speaker', speaker), Math.min(everyMs, 250));
  parts.push(() => {
    offSpeaker();
    document.querySelector<HTMLElement>('[data-nib-vol]')?.removeAttribute('data-nib-vol');
  });
  if (modified) parts.push(startModified(spotify, everyMs));
  return () => {
    parts.forEach((stop) => stop());
    document.body.classList.remove('nib-bar', 'nib-modified');
  };
}

export function startPlayerMode(spotify: SpotifyAdapter, { sidebar, openPanel, everyMs = 500 }: PlayerModeOptions): Unsubscribe {
  const rest = startRestVideo(spotify, { everyMs });
  const stop = $effect.root(() => {
    $effect(() =>
      settings.player === 'nibify' ? keepInRightPanel(sidebar, { open: openPanel, everyMs }) : startBar(spotify, everyMs, settings.player === 'modified'),
    );
  });
  return () => {
    stop();
    rest();
  };
}
