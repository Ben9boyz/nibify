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
    const front = settings.sleeveFront;
    await fireEvent.click(deck()!.querySelector('.slv')!);
    await waitFor(() => expect(panelWords()?.querySelector('li button')).toBeTruthy());
    await fireEvent.click(panelWords()!.querySelector('li:nth-child(2) button')!);
    expect(spotifys).not.toHaveBeenCalled();
    // (and nibify's own handlers still act: the line seeks, the sleeve moved)
    expect(spotify.nowPlaying().positionMs).toBe(10_000);
    expect(loadSettings().sleeveFront).toBe(!front);
  });

  it('Canvas videos is on by default', () => {
    expect(loadSettings().canvasVideo).toBe(true);
    expect(settings.canvasVideo).toBe(true);
  });
});

describe("the modified panel's look (the theme, read as text)", () => {
  const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
  const rule = (sel: string) => new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{]*\\{[^}]*`).exec(css)?.[0] ?? '';

  it('orders the sections Lyrics preview, Next in queue, About the artist, Related music videos, then the rest', () => {
    const order = (sel: string) => Number(/order:\s*(\d+)/.exec(rule(sel))?.[1]);
    expect(order("body.nibify.nib-modified .main-nowPlayingView-panel [data-testid='lyrics-npv-section']")).toBe(1);
    expect(order('body.nibify.nib-modified .main-nowPlayingView-panel :has(> .main-nowPlayingView-contextItemInfo) > :has(.main-nowPlayingView-queue)')).toBe(2);
    expect(order('body.nibify.nib-modified .main-nowPlayingView-panel .main-nowPlayingView-aboutArtist {')).toBe(3);
    expect(order('body.nibify.nib-modified .main-nowPlayingView-panel .main-nowPlayingView-musicVideo')).toBe(4);
    expect(order("body.nibify.nib-modified .main-nowPlayingView-panel :is(:has(> [data-testid='lyrics-npv-section']) > *")).toBe(5);
    // (the sections' own wrapper melts into the song's column, so they all order in one flex column)
    expect(rule("body.nibify.nib-modified .main-nowPlayingView-panel > :has(> .main-nowPlayingView-contextItemInfo) > :has(> [data-testid='lyrics-npv-section'])")).toMatch(/display:\s*contents/);
  });

  it("hides Spotify's Canvas only visually under the turntable, never unmounting it", () => {
    const under = rule('body.nibify.nib-modified:not(.nib-np-video) .main-nowPlayingView-nowPlayingWidget > :not(.nib-np-deck-host)');
    expect(under).toMatch(/opacity:\s*0/);
    expect(under).not.toMatch(/display:\s*none/);
  });
});
