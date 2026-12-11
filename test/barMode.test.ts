// Tune the room's Player setting: the Nibify sidebar (as before) or Spotify's own bottom bar, with nibify's turning
// record in place of the bar's album art, and Spotify's own right panel.
import { flushSync } from 'svelte';
import { settings, setPlayer, loadSettings } from '../src/lib/settings.svelte';
import { startPlayerMode } from '../src/playerMode.svelte';
import { keepInside } from '../src/spotify/keep';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

function spotifyPage() {
  document.body.innerHTML = `
    <div class="Root__right-sidebar"><aside aria-label="Now playing view"></aside></div>
    <footer class="Root__now-playing-bar">
      <div class="main-nowPlayingWidget-coverArt"><img alt=""></div>
      <div class="main-nowPlayingBar-extraControls"><button>vol</button></div>
    </footer>`;
}

describe("keeping a part inside one of Spotify's", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('moves in, moves back after React replaces the spot, and leaves when stopped', () => {
    spotifyPage();
    const host = document.createElement('div');
    const stop = keepInside(host, () => document.querySelector('.main-nowPlayingBar-extraControls'), { first: true, everyMs: 100 });
    expect(host.parentElement?.className).toBe('main-nowPlayingBar-extraControls');
    expect(host.parentElement?.firstElementChild).toBe(host);
    document.querySelector('.main-nowPlayingBar-extraControls')!.replaceWith(Object.assign(document.createElement('div'), { className: 'main-nowPlayingBar-extraControls' }));
    vi.advanceTimersByTime(100);
    expect(host.isConnected).toBe(true);
    stop();
    expect(host.isConnected).toBe(false);
  });
});

describe('the Player setting', () => {
  let stop = () => {};
  beforeEach(() => {
    localStorage.clear();
    setPlayer('sidebar');
    spotifyPage();
  });
  afterEach(() => {
    stop();
    setPlayer('sidebar');
  });

  function begin() {
    const spotify = createFakeSpotify();
    spotify.play([{ ...fakeTrack('Morning'), coverUrl: 'cover:x' }], 'spotify:album:fake');
    const sidebar = document.createElement('div');
    const open = vi.fn();
    stop = startPlayerMode(spotify, { sidebar, openPanel: open, everyMs: 50 });
    flushSync();
    return { spotify, sidebar, open };
  }

  it('is the sidebar by default: the bar stays hidden and the sidebar keeps its panel open', () => {
    expect(loadSettings().player).toBe('sidebar');
    const { sidebar } = begin();
    expect(document.body.classList.contains('nib-bar')).toBe(false);
    expect(sidebar.parentElement?.className).toBe('Root__right-sidebar');
    expect(document.querySelector('.nib-bar-record')).toBeNull();
  });

  it("Spotify's bottom bar: the bar shows, the record turns in its album art's place, and nibify's tools sit in it", () => {
    const { sidebar } = begin();
    setPlayer('bar');
    flushSync();
    expect(document.body.classList.contains('nib-bar')).toBe(true);
    expect(sidebar.isConnected).toBe(false); // Spotify's own right panel
    const record = document.querySelector('.main-nowPlayingWidget-coverArt .nib-bar-record');
    expect(record?.querySelector('.vinyl.on')).toBeTruthy(); // turning
    expect(record?.querySelector('.jacket')).toBeTruthy(); // in its sleeve, the album art in front
    expect(document.querySelector('.main-nowPlayingBar-extraControls .nib-bar-tools [aria-label="2D"], .main-nowPlayingBar-extraControls .nib-bar-tools button')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).player).toBe('bar');
  });

  it('and back to the sidebar', () => {
    const { sidebar } = begin();
    setPlayer('bar');
    flushSync();
    setPlayer('sidebar');
    flushSync();
    expect(document.body.classList.contains('nib-bar')).toBe(false);
    expect(document.querySelector('.nib-bar-record, .nib-bar-tools')).toBeNull();
    expect(sidebar.parentElement?.className).toBe('Root__right-sidebar');
  });
});
