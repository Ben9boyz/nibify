// Where the player is (Settings → Player), kept as the setting says:
//  - the Nibify sidebar (as before): Spotify's bottom bar hidden, the sidebar over Spotify's right panel (panel.ts)
//  - original Spotify: the bar shows (body.nib-bar), nibify's record turns in place of its album art, the 2D/3D
//    switch and ⚙ sit in the top bar, and the right panel is Spotify's own
//  - modified Spotify (#13): as original, with Spotify's Now Playing panel made nibify's (body.nib-modified): the
//    room's colours and nibify's order of its sections (nibify.css), the full-screen turntable at its top, and its
//    Lyrics preview's words drawn as full screen draws them. Spotify's Canvas video stays mounted under the turntable
//    (the 3D TV corner reads it); while one plays and the setting lets it, it shows instead (body.nib-np-video).
import { wayNow } from './lib/shuffleMemory.svelte';
import { every } from './lib/beat';
import { mount, unmount, untrack } from 'svelte';
import { overCanvas } from './lib/overCanvas';
import { coverColours } from './lib/coverColours';
import { oneMove } from './lib/oneMove';
import { turntable } from './lib/turntableSeen.svelte';
import { hasCanvas, noteCanvas, noteWait } from './lib/canvases';
import { holdDark } from './lib/room.svelte';
import { lastPicture, type LastPicture } from './lib/lastPicture';
import { createPlayer } from './lib/player.svelte';
import { startSeekTime } from './lib/seekTime';
import { settings } from './lib/settings.svelte';
import BarRecord from './parts/BarRecord.svelte';
import BarTools from './parts/BarTools.svelte';
import NowPlayingDeck from './parts/NowPlayingDeck.svelte';
import NowPlayingFilm from './parts/NowPlayingFilm.svelte';
import NowPlayingWords from './parts/NowPlayingWords.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepBeforeOrFirst, keepInside } from './spotify/keep';
import { keepInRightPanel } from './spotify/panel';
import { timed } from './lib/lag';
import { filmOn } from './lib/film';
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

/** What the cover-or-Canvas area shows, written on it too for the theme to go by (`data-nib-shows`): from the page's own
 *  classes, every element of the window was styled anew each time a Canvas came, went or was waited for, in the middle
 *  of the song change. */
function markShown(widget: Element | null): void {
  const on = ['video', 'wait'].filter((what) => document.body.classList.contains(`nib-np-${what}`)).join(' ');
  if (widget && (widget.getAttribute('data-nib-shows') ?? '') !== on) widget.setAttribute('data-nib-shows', on);
}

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
  markShown(widget);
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
    if (info) for (const k of kids.slice(0, kids.indexOf(info))) if (!k.classList.contains('nib-np-film')) mark(k, 'nib-np-switch');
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

/** A Canvas taken away: how long the panel keeps its size, the turntable showing there meanwhile as its last picture fades.
 *  Till the next song's shows, when it has one or it's on its way (`COMING_MS`, so nothing is stuck should it never); no
 *  time at all when it has none; long enough to see, when that isn't known (`UNKNOWN_MS`). With no picture to stand
 *  there: only for one on its way, and briefly. */
const COMING_MS = 5000;
const UNKNOWN_MS = 2000;
const EMPTY_MS = 300;
/** a song with no Canvas by now has none */
const NONE_MS = 4000;
/** the last picture fading off what comes after it */
const OFF_MS = 480;
/** A new song's cover and words: nothing in the panel moves till they're there, and then all at once. No longer than this. */
const SETTLE_MS = 1500;
const HELD = 'nib-held';
const GLIDE = { duration: 520, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' };

/** The turntable and the Canvas change places: they fade across each other (nibify.css), and the song's name and all
 *  that's under it glide to where they now belong, from wherever they are just then. */
function changePlaces(shows: boolean): void {
  const column = document.querySelector<HTMLElement>(`${NOW_PLAYING} .nib-np-column`);
  const glides = column?.animate && !document.hidden && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const from = glides ? column.getBoundingClientRect().top : 0;
  for (const a of column?.getAnimations?.() ?? []) if (a.id === 'nib-glide' || a.id === HELD) a.cancel();
  document.body.classList.toggle('nib-np-video', shows);
  markShown(document.querySelector(WIDGET));
  turntable.canvas = shows;
  if (!glides) return;
  const by = from - column.getBoundingClientRect().top;
  if (Math.abs(by) > 0.5) column.animate({ transform: [`translateY(${by}px)`, 'none'] }, { ...GLIDE, id: 'nib-glide' });
}

/** modified Spotify's own parts in Spotify's Now Playing panel, kept there as React redraws it */
function startModified(spotify: SpotifyAdapter, everyMs: number): Unsubscribe {
  const player = createPlayer(spotify, 250);
  /** the last song whose words Spotify has answered for */
  let words = { uri: '', has: false };
  let answered = () => {};
  const onanswer = (uri: string, has: boolean) => {
    words = { uri, has };
    answered();
  };
  const stops = [
    { Part: NowPlayingDeck, cls: 'nib-np-deck-host', spot: WIDGET, first: true },
    { Part: NowPlayingWords, cls: 'nib-np-words-host', spot: LYRICS, first: false },
    { Part: NowPlayingFilm, cls: 'nib-np-film', spot: `${NOW_PLAYING} .nib-np-column`, first: true },
  ].map(({ Part, cls, spot, first }) => {
    const host = document.createElement('div');
    host.className = cls;
    // (inside React's own cover area and lyrics card: a press on the sleeve or a line is nibify's, not theirs too.
    // The part is mounted a level in, so Svelte's own handlers, on its root, act before the press is stopped here.)
    for (const type of ['click', 'pointerdown', 'mousedown'] as const) host.addEventListener(type, (e) => e.stopPropagation());
    const root = host.appendChild(document.createElement('div'));
    const app = mount(Part, { target: root, props: { spotify, player, onanswer } });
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
  /** since when the one shown is gone (0: it isn't) */
  let lostAt = 0;
  /** its last picture, and how far down the song's name stood */
  let last: LastPicture | null = null;
  let stood = 0;
  const column = () => document.querySelector<HTMLElement>(`${NOW_PLAYING} .nib-np-column`);
  /** the Canvas there's a picture of, already */
  let taken = '';
  const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const take = () => {
    const widget = document.querySelector(WIDGET);
    if (lostAt || !shown?.el.isConnected || !widget || document.hidden) return;
    const picture = lastPicture(shown.el, widget);
    if (!picture) return;
    last = picture;
    taken = shown.src;
    stood = column()?.offsetTop ?? 0;
  };
  /** the song, since when, and what was playing in the panel as it began */
  let song = { uri: spotify.nowPlaying().track?.uri ?? '', since: Date.now(), src: '' };
  // the panel as the song changes: its cards stay where they are till the song's things are there (SETTLE_MS at most)
  const cards = oneMove();
  let settled = true;
  let covered = true;
  let settles: ReturnType<typeof setTimeout> | undefined;
  const ready = () =>
    settled || Date.now() - song.since >= SETTLE_MS || (covered && words.uri === song.uri && (!words.has || !!document.querySelector(LYRICS)));
  /** … and the Canvas or the turntable is the new song's own */
  const settle = () => {
    if (settled || !ready()) return;
    const late = Date.now() - song.since >= SETTLE_MS;
    if (!late && (shown ? shown.src === song.src : hasCanvas(spotify.nowPlaying().track) === true)) return;
    settled = true;
    clearTimeout(settles);
    cards.release();
  };
  /** its last picture in its place, and the song's name kept where it was */
  const hold = () => {
    const widget = document.querySelector(WIDGET);
    if (!last || !widget) return;
    last.put(widget);
    const under = column();
    const by = under ? stood - under.offsetTop : 0;
    if (!under?.animate || under.getAnimations?.().some((a) => a.id === HELD)) return;
    if (Math.abs(by) > 0.5) under.animate({ transform: [`translateY(${by}px)`, `translateY(${by}px)`] }, { duration: 1, fill: 'forwards', id: HELD });
  };
  const video = () =>
    untrack(() => {
      const widget = markNowPlaying();
      watch(widget);
      // (a music video always shows, whatever is set for Canvases: it's what's playing)
      const film = filmOn(spotify.nowPlaying().track?.isVideo);
      const el = film && widget?.contains(film) ? film : settings.canvasVideo && canvasPlaying() ? widget!.querySelector('video')! : null;
      const src = el ? el.currentSrc || el.src : '';
      const had = !!shown;
      cards.watch(column());
      const kept = !!el && shown?.el === el && shown.src === src && !lostAt;
      const here = !!el && (el.readyState >= 2 || (shown?.el === el && shown.src === src));
      // (a Canvas after a song without: when the rest is there too)
      if (here && !shown && !ready()) return;
      if (here && (kept || ready() || !last)) shown = { el: el!, src };
      else if (shown && settings.canvasVideo) {
        // (the next song's Canvas, on its way, or none: not the turntable in between, unless it takes a while)
        lostAt ||= Date.now();
        hold();
        const has = el ? true : hasCanvas(spotify.nowPlaying().track);
        const coming = lostAt + (last ? (here || has === false ? 0 : has ? COMING_MS : UNKNOWN_MS) : el ? EMPTY_MS : 0) - Date.now();
        const left = last && !ready() ? Math.max(coming, song.since + SETTLE_MS - Date.now()) : coming;
        if (left > 0) {
          body.add('nib-np-wait');
          markShown(widget);
          clearTimeout(waits);
          waits = setTimeout(video, left);
          return;
        }
        noteWait(`none came (${has === undefined ? 'not known' : has ? 'expected' : 'known to have none'}, ${last ? 'its picture stood' : 'no picture to stand'} ${Date.now() - lostAt} ms)`);
        shown = null;
      } else shown = null;
      clearTimeout(waits);
      waits = undefined;
      const back = lostAt > 0 && !!shown;
      if (back) noteWait(`the next came after ${Date.now() - lostAt} ms${last ? '' : ', no picture to stand'}`);
      // (it went and came: this song's own, if the very same)
      if (back) song.src = '';
      lostAt = 0;
      body.remove('nib-np-wait');
      markShown(widget);
      const shows = !!shown;
      // (another Canvas in its place: the name may stand elsewhere under this one)
      if (body.contains('nib-np-video') !== shows || back) changePlaces(shows);
      if (had && last?.there) {
        last.leave(calm() ? 0 : OFF_MS);
        last = null;
        taken = '';
      }
      settle();
      // (whether this song has one: seen now, or clear by now)
      if (shown ? src !== song.src || Date.now() - song.since > NONE_MS : widget && settings.canvasVideo && !document.hidden && Date.now() - song.since > NONE_MS) noteCanvas(song.uri, shows);
      holdDark(shows || (settings.canvasVideo && hasCanvas(spotify.nowPlaying().track) === true));
      // (one to stand there however suddenly it goes. Once: it's taken again as the song changes, when there's time)
      if (shown && shown.src !== taken) take();
      // (its text coloured by the video behind it; nobody sees it in a hidden window or under full screen)
      if (!document.hidden && !document.body.classList.contains('nib-full')) over.look(shows ? (widget?.querySelector('video') ?? null) : null);
    });
  // (Spotify takes the video away, or gives it another, in the middle of a change: seen before that's drawn)
  let watched: Element | null = null;
  const swaps = new MutationObserver(() => shown && video());
  const watch = (widget: Element | null) => {
    if (widget === watched) return;
    watched = widget;
    swaps.disconnect();
    if (!widget) return;
    swaps.observe(widget, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    if (widget.parentElement) swaps.observe(widget.parentElement, { childList: true });
  };
  answered = video;
  video();
  const timer = every(timed('player: video', video), everyMs);
  // (and the moment a video there has a picture, or starts on another)
  const onVideo = (e: Event) => e.target instanceof HTMLVideoElement && e.target.closest(NOW_PLAYING) && video();
  const said = ['loadstart', 'loadeddata', 'error'] as const;
  for (const type of said) document.addEventListener(type, onVideo, true);
  // (its picture is taken as the song changes, while it's still there)
  const offSong = spotify.onSongChange((now) => {
    take();
    const uri = now.track?.uri ?? '';
    if (uri !== song.uri) {
      song = { uri, since: Date.now(), src: shown?.src ?? '' };
      // (on to the next while waiting: that one's own time)
      if (lostAt) lostAt = Date.now();
      const cover = now.track?.coverUrl;
      covered = !cover;
      const there = () => {
        if (song.uri !== uri) return;
        covered = true;
        video();
      };
      settled = document.hidden || !uri;
      if (settled) cards.release();
      else cards.hold();
      if (cover) void coverColours(cover).then(there, there);
      clearTimeout(settles);
      settles = setTimeout(video, SETTLE_MS);
    }
    video();
  });
  return () => {
    timer();
    clearTimeout(waits);
    clearTimeout(settles);
    answered = () => {};
    cards.stop();
    for (const a of column()?.getAnimations?.() ?? []) if (a.id === HELD) a.cancel();
    swaps.disconnect();
    offSong();
    last?.leave(0);
    holdDark(false);
    for (const type of said) document.removeEventListener(type, onVideo, true);
    over.stop();
    stops.forEach((stop) => stop());
    player.stop();
    body.remove('nib-np-video', 'nib-np-wait');
    markShown(document.querySelector(WIDGET));
    turntable.canvas = false;
  };
}

export interface PlayerModeOptions {
  /** the sidebar player's host and its panel: not on offer any more (the owner has the Nibify player), kept for its tests */
  sidebar?: HTMLElement;
  openPanel?: () => void;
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
  const toolsApp = mount(BarTools, { target: tools, props: { spotify } });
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
  // (shuffle on: Spotify's button says so in its label alone, in the listener's language, so nibify says it for nibify.css)
  const shuffled = () => {
    const buttons = document.querySelector<HTMLElement>(`:is(${BAR}) .player-controls__buttons`);
    const is = wayNow(spotify.nowPlaying());
    if (buttons && buttons.dataset.nibShuffle !== is) buttons.dataset.nibShuffle = is;
  };
  shuffled();
  const offShuffled = every(timed('player: shuffle', shuffled), Math.min(everyMs, 250));
  // (a button pressed with the mouse wears no ring, whatever Spotify does with the focus after; Tab brings rings back)
  const byMouse = () => {
    const bar = document.querySelector<HTMLElement>(BAR);
    if (bar) bar.dataset.nibMouse = '';
  };
  const byKeys = (e: KeyboardEvent) => e.key === 'Tab' && document.querySelector<HTMLElement>('[data-nib-mouse]')?.removeAttribute('data-nib-mouse');
  document.addEventListener('pointerdown', byMouse, { capture: true, passive: true });
  document.addEventListener('keydown', byKeys, true);
  parts.push(() => {
    offShuffled();
    document.removeEventListener('pointerdown', byMouse, { capture: true });
    document.removeEventListener('keydown', byKeys, true);
    document.querySelector('[data-nib-shuffle]')?.removeAttribute('data-nib-shuffle');
    document.querySelector('[data-nib-mouse]')?.removeAttribute('data-nib-mouse');
  });
  if (modified) parts.push(startModified(spotify, everyMs));
  return () => {
    parts.forEach((stop) => stop());
    document.body.classList.remove('nib-bar', 'nib-modified');
  };
}

export function startPlayerMode(spotify: SpotifyAdapter, { sidebar, openPanel = () => {}, everyMs = 500 }: PlayerModeOptions = {}): Unsubscribe {
  const rest = startRestVideo(spotify, { everyMs });
  const stop = $effect.root(() => {
    $effect(() =>
      settings.player === 'nibify' && sidebar ? keepInRightPanel(sidebar, { open: openPanel, everyMs }) : startBar(spotify, everyMs, settings.player !== 'original'),
    );
  });
  return () => {
    stop();
    rest();
  };
}
