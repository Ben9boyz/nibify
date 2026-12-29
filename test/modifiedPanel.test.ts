// Modified Spotify (#18, #19, the owner's ask): Spotify's Now Playing panel made nibify's. The full-screen turntable
// at its top unless a Canvas video plays and the setting lets it; the Lyrics preview's words drawn as full screen
// draws them; the room's colours and nibify's section order (the theme, read as text).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, waitFor } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { loadSettings, setCanvasVideo, setPanelTurntable, setPlayer, settings } from '../src/lib/settings.svelte';
import { startFullScreen } from '../src/lib/fullscreen';
import { startPlayerMode } from '../src/playerMode.svelte';

const closeFull = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
import type { Lyrics } from '../src/spotify/adapter';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const songs = [fakeTrack('Morning', 'spotify:album:sun', 100_000), fakeTrack('Noon', 'spotify:album:sun', 300_000)];
const SYNCED: Lyrics = {
  synced: true,
  provider: 'Musixmatch',
  lines: [
    { ms: 0, text: 'Here comes the light' },
    { ms: 10_000, text: 'over the hill' },
    { ms: 30_000, text: 'and it stays' },
  ],
};

/** Spotify 1.3.13's Now Playing panel, as the owner's Report 9 printed it (hashed classes made up) */
function widget(canvas: boolean) {
  return `<div class="main-nowPlayingView-nowPlayingWidget"><div class="main-nowPlayingView-canvasContainer"><div class="main-nowPlayingView-canvasVisualEnhancement"><div>${canvas ? '<video src="blob:canvas"></video>' : '<video></video>'}</div></div></div></div>`;
}
function spotifyPage(canvas = false) {
  document.body.innerHTML = `
    <div class="Root__right-sidebar"><div class="Root__right-sidebar-peek"><div class="main-nowPlayingView-container">
      <aside aria-label="Now playing view"><div>
        <div class="main-nowPlayingView-mainContainerV2"><div><div class="main-nowPlayingView-panel">
          ${widget(canvas)}
          <div class="abo3">
            <div class="main-nowPlayingView-contextItemInfo">Morning</div>
            <div class="bl1I">
              <div class="main-nowPlayingView-section" data-testid="lyrics-npv-section" style="background: rgb(16, 40, 64)">
                <div class="main-nowPlayingView-sectionHeader"><h2>Lyrics preview</h2></div>
                <div class="ZZZv"><div class="lyrics-lyricsContent-text">spotify's line</div></div>
              </div>
              <div class="main-nowPlayingView-section main-nowPlayingView-musicVideo"><h2>Related music videos</h2></div>
              <div class="main-nowPlayingView-section main-nowPlayingView-aboutArtist"><h2>About the artist</h2></div>
              <section class="iHJ6"><h2>Credits</h2></section>
            </div>
            <div class="kRXk"><section class="iHJ6"><div class="main-nowPlayingView-queue"><h2>Next in queue</h2></div></section></div>
          </div>
        </div></div></div>
      </div></aside>
    </div></div></div>
    <footer class="Root__now-playing-bar">
      <div data-testid="cover-art-container"><button data-testid="cover-art-button"><div class="main-nowPlayingWidget-coverArt"><img alt=""></div></button></div>
      <div class="main-nowPlayingBar-extraControls"><button data-testid="lyrics-button">lyrics</button></div>
    </footer>`;
}

const deck = () => document.querySelector('.main-nowPlayingView-nowPlayingWidget > .nib-np-deck-host');
const panelWords = () => document.querySelector('[data-testid="lyrics-npv-section"] > .nib-np-words-host');
const showsVideo = () => document.body.classList.contains('nib-np-video');

// (jsdom loads no video: how far each has come, as it would say)
let loaded = 4;
Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { configurable: true, get: () => loaded });
beforeEach(() => void (loaded = 4));

describe("modified Spotify's Now Playing panel", () => {
  let stop = () => {};
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.clear();
    setPlayer('nibify');
    setCanvasVideo(true);
  });
  afterEach(() => {
    stop();
    stop = () => {};
    setPlayer('nibify');
    setCanvasVideo(true);
    setPanelTurntable(true);
    vi.useRealTimers();
  });

  function begin({ canvas = false, lyrics = {} as Record<string, Lyrics | null> } = {}) {
    spotifyPage(canvas);
    const spotify = createFakeSpotify({ lyrics });
    spotify.play(songs, 'spotify:album:sun');
    stop = startPlayerMode(spotify, { sidebar: document.createElement('div'), openPanel: () => {}, everyMs: 50 });
    flushSync();
    return spotify;
  }

  it('puts the full-screen turntable at the top of the panel, first in its cover-or-Canvas area', () => {
    setPlayer('modified');
    begin();
    expect(deck()).toBeTruthy();
    expect(deck()?.parentElement?.firstElementChild).toBe(deck());
    expect(deck()?.querySelector('.slv')).toBeTruthy(); // the sleeve
    expect(deck()?.querySelector('.tt .vinyl.on')).toBeTruthy(); // the record turning on the platter
    expect(showsVideo()).toBe(false); // no Canvas: the turntable shows
  });

  it('with Turntable off, just the album and its record turning beside it, as in the bottom bar (kept)', () => {
    setPlayer('modified');
    begin();
    setPanelTurntable(false);
    flushSync();
    expect(deck()?.querySelector('.tt')).toBeNull(); // no turntable, no arm
    expect(deck()?.querySelector('.album .jacket')).toBeTruthy(); // the sleeve
    expect(deck()?.querySelector('.album .vinyl.on')).toBeTruthy(); // its record, turning
    expect(loadSettings().panelTurntable).toBe(false);
    setPanelTurntable(true);
    flushSync();
    expect(deck()?.querySelector('.tt .vinyl.on')).toBeTruthy();
  });

  it('a click on the turntable, or on the album with Turntable off, opens full screen; the sleeve keeps its own press', async () => {
    setPlayer('modified');
    const spotify = begin();
    const offFull = startFullScreen(spotify, { tickMs: 10 });
    try {
      await fireEvent.click(deck()!.querySelector('.slv')!);
      expect(document.querySelector('#nibify-full')).toBeNull();
      await fireEvent.click(deck()!.querySelector('.slv')!); // (and back)
      await fireEvent.click(deck()!.querySelector('.tt')!);
      await waitFor(() => expect(document.querySelector('#nibify-full')).toBeTruthy());
      closeFull();
      setPanelTurntable(false);
      flushSync();
      await fireEvent.click(deck()!.querySelector('button.album')!);
      await waitFor(() => expect(document.querySelectorAll('#nibify-full')).toHaveLength(1));
    } finally {
      offFull();
    }
  });

  it('a song with a Canvas plays its video instead; the turntable steps aside', () => {
    setPlayer('modified');
    begin({ canvas: true });
    expect(showsVideo()).toBe(true);
  });

  it('with Canvas videos off the turntable is always there, the video still mounted underneath (the 3D TV reads it)', () => {
    setPlayer('modified');
    begin({ canvas: true });
    setCanvasVideo(false);
    vi.advanceTimersByTime(60);
    expect(showsVideo()).toBe(false);
    expect(deck()).toBeTruthy();
    expect(document.querySelector('.main-nowPlayingView-nowPlayingWidget video')?.isConnected).toBe(true);
    expect(loadSettings().canvasVideo).toBe(false); // kept between restarts
  });

  it('follows the Canvas as Spotify swaps it between songs', () => {
    setPlayer('modified');
    begin();
    document.querySelector('.main-nowPlayingView-nowPlayingWidget')!.outerHTML = widget(true);
    vi.advanceTimersByTime(60);
    expect(showsVideo()).toBe(true);
    expect(deck()).toBeTruthy(); // back in the new area, hidden by the theme
  });

  // (the owner's screenshot: an empty black box, till the video had come)
  it('a Canvas on its way: the turntable stays until it has a picture, then gives way at once', () => {
    setPlayer('modified');
    loaded = 0;
    begin({ canvas: true });
    vi.advanceTimersByTime(2000);
    expect(showsVideo()).toBe(false);
    loaded = 2;
    const v = document.querySelector('.main-nowPlayingView-nowPlayingWidget video')!;
    v.dispatchEvent(new Event('loadeddata'));
    expect(showsVideo()).toBe(true);
    loaded = 1; // (its loop starting over)
    vi.advanceTimersByTime(1000);
    expect(showsVideo()).toBe(true);
    expect(document.body.classList.contains('nib-np-wait')).toBe(false);
  });

  it("the next song's Canvas gets a moment to come before the turntable is back meanwhile", () => {
    setPlayer('modified');
    begin({ canvas: true });
    expect(showsVideo()).toBe(true);
    const waits = () => document.body.classList.contains('nib-np-wait');
    const next = () => (document.querySelector('.main-nowPlayingView-nowPlayingWidget')!.outerHTML = widget(true));
    loaded = 0;
    next();
    vi.advanceTimersByTime(60);
    expect([showsVideo(), waits()]).toEqual([true, true]);
    loaded = 4;
    document.querySelector('.main-nowPlayingView-nowPlayingWidget video')!.dispatchEvent(new Event('loadeddata'));
    expect([showsVideo(), waits()]).toEqual([true, false]);
    loaded = 0;
    next();
    vi.advanceTimersByTime(500);
    expect([showsVideo(), waits()]).toEqual([false, false]);
  });

  // (the owner's ask: the panel resized, and resized back, between two songs; and before the next one's words were there)
  describe('as the song changes', () => {
    const list = [fakeTrack('One', 'spotify:album:a', 100_000), fakeTrack('Two', 'spotify:album:b', 100_000), fakeTrack('Three', 'spotify:album:c', 100_000)].map((s) => ({ ...s, coverUrl: null }));
    const video = () => document.querySelector('.main-nowPlayingView-nowPlayingWidget video')!;
    /** when Spotify answers for each song's words */
    let answer: Record<string, (l: Lyrics | null) => void>;
    function playing(canvas: boolean) {
      setPlayer('modified');
      spotifyPage(canvas);
      const spotify = createFakeSpotify({});
      answer = {};
      spotify.lyrics = (t) => new Promise((done) => (answer[t.name] = done));
      spotify.play(list, 'spotify:album:a');
      stop = startPlayerMode(spotify, { sidebar: document.createElement('div'), openPanel: () => {}, everyMs: 50 });
      flushSync();
      return spotify;
    }
    const to = (spotify: ReturnType<typeof createFakeSpotify>, i: number) => {
      spotify.play(list, 'spotify:album:a', i);
      flushSync();
    };

    it("a Canvas after a song without comes only once the song's words have been answered for", async () => {
      const spotify = playing(false);
      to(spotify, 1);
      video().setAttribute('src', 'blob:two');
      vi.advanceTimersByTime(400);
      expect(showsVideo()).toBe(false);
      answer.Two!(null);
      await vi.advanceTimersByTimeAsync(10);
      expect(showsVideo()).toBe(true);
    });

    it('words that never come hold nothing up for long', () => {
      const spotify = playing(false);
      to(spotify, 1);
      video().setAttribute('src', 'blob:two');
      vi.advanceTimersByTime(1400);
      expect(showsVideo()).toBe(false);
      vi.advanceTimersByTime(200);
      expect(showsVideo()).toBe(true);
    });

    it("the song before's words keep their room while the next one's are found", async () => {
      const spotify = playing(false);
      answer.One!(SYNCED);
      await waitFor(() => expect(panelWords()?.querySelectorAll('li')).toHaveLength(3));
      to(spotify, 1);
      const kept = panelWords()!.querySelector('ol')!;
      expect(kept.classList.contains('going')).toBe(true);
      expect((kept as HTMLElement).inert).toBe(true);
      answer.Two!({ ...SYNCED, lines: SYNCED.lines.slice(0, 2) });
      await waitFor(() => expect(panelWords()?.querySelectorAll('li')).toHaveLength(2));
      expect(panelWords()!.querySelector('ol')!.classList.contains('going')).toBe(false);
      to(spotify, 2);
      answer.Three!(null);
      await waitFor(() => expect(panelWords()?.querySelector('ol')).toBeNull());
    });
  });

  it("Spotify's Switch to video stays right under the video, over the song's name", () => {
    setPlayer('modified');
    begin({ canvas: true });
    document.querySelector('.abo3')!.insertAdjacentHTML('afterbegin', '<div class="zSYd"><button aria-label="Switch to video"></button></div>');
    vi.advanceTimersByTime(60);
    expect(document.querySelector('.zSYd')!.classList.contains('nib-np-switch')).toBe(true);
  });

  it('the turntable comes back when React replaces the panel', () => {
    setPlayer('modified');
    begin();
    document.querySelector('.main-nowPlayingView-nowPlayingWidget')!.outerHTML = widget(false);
    vi.advanceTimersByTime(60);
    expect(deck()).toBeTruthy();
  });

  it("draws the Lyrics preview's words as full screen does, the sung line lit, a line pressed seeks to it", async () => {
    setPlayer('modified');
    const spotify = begin({ lyrics: { [songs[0]!.uri]: SYNCED } });
    expect(panelWords()).toBeTruthy();
    await waitFor(() => expect(panelWords()?.querySelectorAll('li')).toHaveLength(3));
    expect(panelWords()?.querySelector('li.sung')?.textContent).toBe('Here comes the light');
    await fireEvent.click(panelWords()!.querySelector('li:nth-child(3) button')!);
    expect(spotify.nowPlaying().positionMs).toBe(30_000);
    await waitFor(() => expect(panelWords()?.querySelector('li.sung')?.textContent).toBe('and it stays'));
  });

  it('original Spotify leaves the panel as Spotify has it', () => {
    setPlayer('original');
    begin({ canvas: true });
    expect(deck()).toBeNull();
    expect(panelWords()).toBeNull();
    expect(showsVideo()).toBe(false);
  });

  for (const to of ['original', 'nibify'] as const)
    it(`switching from modified to ${to} takes it all away`, () => {
      setPlayer('modified');
      begin({ canvas: true });
      setPlayer(to);
      flushSync();
      expect(deck()).toBeNull();
      expect(panelWords()).toBeNull();
      expect(showsVideo()).toBe(false);
    });

  it('a song with no Canvas after one: the turntable is back, and back off again with the switch on', () => {
    setPlayer('modified');
    begin({ canvas: true });
    document.querySelector('.main-nowPlayingView-nowPlayingWidget video')!.removeAttribute('src');
    vi.advanceTimersByTime(60);
    expect(showsVideo()).toBe(false);
    document.querySelector('.main-nowPlayingView-nowPlayingWidget video')!.setAttribute('src', 'blob:next');
    setCanvasVideo(false);
    vi.advanceTimersByTime(60);
    expect(showsVideo()).toBe(false);
    setCanvasVideo(true);
    vi.advanceTimersByTime(60);
    expect(showsVideo()).toBe(true);
  });

  it("a press on the turntable or a line stays nibify's: Spotify's cover area and lyrics card don't get it", async () => {
    setPlayer('modified');
    const spotify = begin({ lyrics: { [songs[0]!.uri]: SYNCED } });
    const spotifys = vi.fn();
    document.querySelector('.main-nowPlayingView-nowPlayingWidget')!.addEventListener('click', spotifys);
    document.querySelector('[data-testid="lyrics-npv-section"]')!.addEventListener('click', spotifys);
    const sleeve = () => deck()!.querySelector('.slv')!;
    expect(sleeve().classList.contains('front')).toBe(true);
    await fireEvent.click(sleeve());
    await waitFor(() => expect(panelWords()?.querySelector('li button')).toBeTruthy());
    await fireEvent.click(panelWords()!.querySelector('li:nth-child(2) button')!);
    expect(spotifys).not.toHaveBeenCalled();
    // (and nibify's own handlers still act: the line seeks, the sleeve moved)
    expect(spotify.nowPlaying().positionMs).toBe(10_000);
    expect(sleeve().classList.contains('front')).toBe(false);
    // (for this record alone: the next starts with its sleeve over the record again, and so does this one next time)
    const other = { ...fakeTrack('Elsewhere'), album: { ...fakeTrack('Elsewhere').album, uri: 'spotify:album:elsewhere' } };
    spotify.play([other], 'spotify:album:elsewhere');
    await waitFor(() => expect(sleeve().classList.contains('front')).toBe(true));
    spotify.play(songs, null);
    await new Promise((r) => setTimeout(r, 60));
    expect(sleeve().classList.contains('front')).toBe(true);
    expect(loadSettings().sleeveOver).toBe(true);
  });

  it('Canvas videos is on by default', () => {
    expect(loadSettings().canvasVideo).toBe(true);
    expect(settings.canvasVideo).toBe(true);
  });
});

// the owner's Mac (Report, Spotify 1.3.13 on macOS): the same panel with only Spotify's hashed class names, none of
// Spicetify's readable ones; found by the cover slot's and the Lyrics preview's test ids instead
describe("modified Spotify's Now Playing panel on the Mac", () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    stop = () => {};
    setPlayer('nibify');
  });
  function macPage(canvas = false) {
    const top = canvas
      ? '<div class="gGu8"><div class="b29_"><div class="Tp2A"><div><div class="AfOu"><video src="blob:canvas"></video></div></div></div></div></div>'
      : '<div class="gGu8"><div data-testid="cover-art-slot"><div class="wsjL"><img alt=""></div></div></div>';
    document.body.innerHTML = `
      <div class="Root__right-sidebar"><div class="Root__right-sidebar-peek"><div class="main-nowPlayingView-container">
        <aside aria-label="Now playing view"><div class="hMmF">
          <div class="PsO1 main-actionBar-ActionBarContainer"><div><div class="hBu1">
            ${top}
            <div class="W3Ai">
              <div class="gDhO" style="display: none"></div>
              <div class="D7OE"><div class="main-trackInfo-overlay"><a>Morning</a></div></div>
              <div class="YobB">
                <div class="nL2a" data-testid="lyrics-npv-section">
                  <div class="vDXW"><h2>Lyrics preview</h2></div>
                  <div class="FOuU"><div>spotify's line</div></div>
                </div>
                <div class="nL2a wZK0"><h2>Related music videos</h2><div class="search-searchCategory-contentArea"></div></div>
                <div class="nL2a Gymd"><h2>About the artist</h2></div>
                <section class="vMBn"><h2>Credits</h2></section>
              </div>
              <div class="owI4"><section class="vMBn"><h2>Next in queue</h2></section></div>
            </div>
          </div></div></div>
        </div></aside>
      </div></div></div>
      <footer class="Root__now-playing-bar">
        <div data-testid="cover-art-container"><button data-testid="cover-art-button"><div class="main-nowPlayingWidget-coverArt"><img alt=""></div></button></div>
        <div class="main-nowPlayingBar-extraControls"><button data-testid="lyrics-button">lyrics</button></div>
      </footer>`;
  }

  it('puts the turntable in the cover slot\'s area and the words in the Lyrics preview, its heading kept', () => {
    setPlayer('modified');
    macPage();
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    stop = startPlayerMode(spotify, { sidebar: document.createElement('div'), openPanel: () => {}, everyMs: 50 });
    flushSync();
    const deck = document.querySelector('.gGu8 > .nib-np-deck-host');
    expect(deck).toBeTruthy();
    expect(deck?.parentElement?.firstElementChild).toBe(deck);
    expect(document.querySelector('[data-testid="lyrics-npv-section"] > .nib-np-words-host')).toBeTruthy();
    const marked = (sel: string) => [...document.querySelector(sel)!.classList].filter((c) => c.startsWith('nib-np-'));
    expect(marked('.gGu8')).toEqual(['nib-np-widget']);
    // (React writing the class afresh leaves the attribute the theme goes by)
    const area = document.querySelector('.gGu8')!;
    area.className = 'gGu8 scrolled';
    expect(area.getAttribute('data-nib-np')).toBe('widget');
    expect(document.querySelectorAll('[data-nib-np]')).toHaveLength(1);
    expect(marked('.hBu1')).toEqual(['nib-np-panel']);
    expect(marked('.W3Ai')).toEqual(['nib-np-column']);
    expect(marked('.D7OE')).toEqual(['nib-np-info']);
    expect(marked('.YobB')).toEqual(['nib-np-sections']);
    expect(marked('.owI4')).toEqual(['nib-np-queue']);
    expect(marked('.vDXW')).toEqual(['nib-np-head']);
  });
  // (the owner's Mac Report, a song with a Canvas: the cover slot gives way to the video, so its test id is gone)
  function macBegin(canvasVideo: boolean) {
    setPlayer('modified');
    setCanvasVideo(canvasVideo);
    macPage(true);
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    stop = startPlayerMode(spotify, { sidebar: document.createElement('div'), openPanel: () => {}, everyMs: 50 });
    flushSync();
  }

  it('a song with a Canvas, Canvas videos off: the turntable still takes the top, the video kept under it', () => {
    macBegin(false);
    expect(document.querySelector('.gGu8')?.classList.contains('nib-np-widget')).toBe(true);
    expect(document.querySelector('.gGu8 > .nib-np-deck-host')).toBeTruthy();
    expect(document.querySelector('.gGu8 video')).toBeTruthy(); // still mounted, for the 3D TV
    expect(document.body.classList.contains('nib-np-video')).toBe(false);
    setCanvasVideo(true);
  });

  it('a song with a Canvas, Canvas videos on: the video shows, the turntable steps aside', async () => {
    macBegin(true);
    await waitFor(() => expect(document.body.classList.contains('nib-np-video')).toBe(true));
  });
});

describe("the modified panel's look (the theme, read as text)", () => {
  const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
  const rule = (sel: string) => new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{]*\\{[^}]*`).exec(css)?.[0] ?? '';

  it('orders the sections Lyrics preview, Next in queue, About the artist, Related music videos, then the rest', () => {
    const order = (sel: string) => Number(/order:\s*(\d+)/.exec(rule(sel))?.[1]);
    expect(order("body.nibify.nib-modified .nib-np-sections > [data-testid='lyrics-npv-section']")).toBe(1);
    expect(order('body.nibify.nib-modified .nib-np-queue,')).toBe(2);
    expect(order('body.nibify.nib-modified .nib-np-sections > .main-nowPlayingView-aboutArtist {')).toBe(3);
    expect(order('body.nibify.nib-modified .nib-np-sections > :is(.main-nowPlayingView-musicVideo')).toBe(4);
    expect(order('body.nibify.nib-modified :is(.nib-np-sections, .nib-np-column) > *')).toBe(5);
    // (the sections' own wrapper melts into the song's column, so they all order in one flex column)
    expect(rule('body.nibify.nib-modified .nib-np-sections {')).toMatch(/display:\s*contents/);
  });

  it("hides Spotify's Canvas only visually under the turntable, never unmounting it", () => {
    const under = rule("body.nibify.nib-modified [data-nib-np='widget']:not([data-nib-shows~='video']) > :not(.nib-np-deck-host, .nib-np-last)");
    expect(under).toMatch(/opacity:\s*0/);
    expect(under).not.toMatch(/display:\s*none/);
  });

  it('finds the cover-or-Canvas area by an attribute, as React wipes the class on a scroll (Report 9)', () => {
    expect(css).toContain("body.nibify.nib-modified [data-nib-np='widget']:not([data-nib-shows~='video']) {");
  });

  // (measured: a :has(> …) asked of every part of the panel had any change anywhere on the page cost 3 to 5 ms)
  // (as a class of the page, each Canvas that came or went had every element of the window styled anew)
  it("goes by what the area itself says it shows, never by a class of the page", () => {
    expect(css.replace(/\/\*[^]*?\*\//g, '')).not.toMatch(/nib-np-(video|wait)/);
  });

  it('asks no :has of just any part of the panel', () => {
    const rules = css.replace(/\/\*[^]*?\*\//g, '');
    expect(rules).not.toMatch(/:has\([^)]*nib-np-/);
    expect(rules).not.toMatch(/:has\((?:[^()]|\([^()]*\))*\) \*/);
  });
});
