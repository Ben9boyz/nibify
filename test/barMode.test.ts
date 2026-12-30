// Tune the room's Player setting: the Nibify sidebar (as before) or Spotify's own bottom bar, with nibify's turning
// record in place of the bar's album art, and Spotify's own right panel.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { startFullScreen } from '../src/lib/fullscreen';
import { lockNow, locks, setMode, startLocks, startSheet } from '../src/lib/lock.svelte';
import { setLockAsk } from '../src/lib/settings.svelte';
import { settings, setBarRecord, setPlayer } from '../src/lib/settings.svelte';
import { turntable } from '../src/lib/turntableSeen.svelte';
import { startPlayerMode } from '../src/playerMode.svelte';
import { keepInside } from '../src/spotify/keep';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

function spotifyPage() {
  document.body.innerHTML = `
    <div class="Root__right-sidebar"><aside aria-label="Now playing view"></aside></div>
    <footer class="Root__now-playing-bar">
      <div data-testid="now-playing-widget-v2">
        <div data-testid="cover-art-container"><button data-testid="cover-art-button"><div class="main-nowPlayingWidget-coverArt"><img alt=""></div></button></div>
        <div class="main-nowPlayingWidget-trackInfo">song</div>
      </div>
      <div class="main-nowPlayingBar-extraControls">
        <button data-testid="control-button-npv">npv</button>
        <button data-testid="lyrics-button">lyrics</button>
        <button data-testid="control-button-queue">queue</button>
        <button>vol</button>
        <button data-testid="fullscreen-mode-button">full</button>
      </div>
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
    setPlayer('nibify');
    setBarRecord(true);
    spotifyPage();
  });
  afterEach(() => {
    stop();
    setPlayer('nibify');
    setBarRecord(false);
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

  it('the sidebar player: the bar stays hidden and the sidebar keeps its panel open', () => {
    const { sidebar } = begin();
    expect(document.body.classList.contains('nib-bar')).toBe(false);
    expect(sidebar.parentElement?.className).toBe('Root__right-sidebar');
    expect(document.querySelector('.nib-bar-record')).toBeNull();
  });

  it("original Spotify: the bar shows, the record turns in its album art's place, and nibify's tools sit in it", async () => {
    const { sidebar } = begin();
    setPlayer('original');
    flushSync();
    expect(document.body.classList.contains('nib-bar')).toBe(true);
    expect(document.body.classList.contains('nib-modified')).toBe(false);
    expect(sidebar.isConnected).toBe(false); // Spotify's own right panel
    const record = document.querySelector('.main-nowPlayingWidget-coverArt .nib-bar-record');
    await waitFor(() => expect(record?.querySelector('.vinyl.on')).toBeTruthy()); // turning
    expect(document.body.classList.contains('nib-bar-up')).toBe(true);
    expect(record?.querySelector('.jacket')).toBeTruthy(); // in its sleeve, the album art in front
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).player).toBe('original');
  });

  it('modified Spotify: the bar, and the body marked for the modified panel', () => {
    const { sidebar } = begin();
    setPlayer('modified');
    flushSync();
    expect(document.body.classList.contains('nib-bar')).toBe(true);
    expect(document.body.classList.contains('nib-modified')).toBe(true);
    expect(sidebar.isConnected).toBe(false);
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).player).toBe('modified');
  });

  it("the bar's record is out only while none turns in the panel: a Canvas there, or no panel", async () => {
    begin();
    setPlayer('original');
    flushSync();
    const vinyl = () => document.querySelector('.nib-bar-record .vinyl');
    const up = () => document.body.classList.contains('nib-bar-up');
    await waitFor(() => expect(vinyl()).toBeTruthy());
    turntable.there = true;
    await waitFor(() => expect(up()).toBe(false));
    // (it slides in before it's gone)
    expect(vinyl()).toBeTruthy();
    await waitFor(() => expect(vinyl()).toBeNull());
    expect(document.querySelector('.nib-bar-record .jacket')).toBeTruthy();
    turntable.canvas = true;
    await waitFor(() => expect(up() && vinyl()).toBeTruthy());
    turntable.there = turntable.canvas = false;
  });

  it("is Spotify's plain cover until the record is asked for, and a press on it opens full screen all the same", async () => {
    setBarRecord(false);
    begin();
    setPlayer('modified');
    flushSync();
    const { body } = document;
    expect(body.classList.contains('nib-bar-disc')).toBe(false);
    expect(body.classList.contains('nib-bar-up')).toBe(false);
    expect(document.querySelector('.nib-bar-record .sleeve')).toBeNull();
    setBarRecord(true);
    await waitFor(() => expect(document.querySelector('.nib-bar-record .sleeve')).toBeTruthy());
    expect(body.classList.contains('nib-bar-disc')).toBe(true);
  });

  const MODES = ['nibify', 'modified', 'original'] as const;
  for (const from of MODES)
    for (const to of MODES)
      if (from !== to)
        it(`switching from ${from} to ${to} leaves nothing of ${from} behind`, () => {
          setPlayer(from);
          const { sidebar } = begin();
          setPlayer(to);
          flushSync();
          expect(document.body.classList.contains('nib-bar')).toBe(to !== 'nibify');
          expect(document.body.classList.contains('nib-modified')).toBe(to === 'modified');
          expect(document.querySelectorAll('.nib-bar-record')).toHaveLength(to === 'nibify' ? 0 : 1);
          expect(sidebar.isConnected).toBe(to === 'nibify');
        });

  it('stopping leaves nothing behind', () => {
    setPlayer('modified');
    begin();
    stop();
    stop = () => {};
    expect(document.body.classList.contains('nib-bar')).toBe(false);
    expect(document.body.classList.contains('nib-modified')).toBe(false);
    expect(document.querySelector('.nib-bar-record')).toBeNull();
  });

  it('and back to the sidebar', () => {
    const { sidebar } = begin();
    setPlayer('original');
    flushSync();
    setPlayer('nibify');
    flushSync();
    expect(document.body.classList.contains('nib-bar')).toBe(false);
    expect(document.querySelector('.nib-bar-record')).toBeNull();
    expect(sidebar.parentElement?.className).toBe('Root__right-sidebar');
  });
});

// #17: in both Spotify modes, a turntable button where Spotify's Lyrics button was, opening nibify's full screen (with
// its own lyrics), and the lock beside it (in Free too). Spotify's Lyrics and full-screen buttons are hidden.
describe("the bottom bar's turntable and lock", () => {
  const stops: (() => void)[] = [];
  const record = [fakeTrack('One', 'spotify:album:sun', 100_000), fakeTrack('Two', 'spotify:album:sun', 100_000)];
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setPlayer('nibify');
    spotifyPage();
  });
  afterEach(() => {
    stops.splice(0).reverse().forEach((s) => s());
    setPlayer('nibify');
    setLockAsk('popup');
    document.body.innerHTML = '';
  });

  function begin(player: 'modified' | 'original' | 'nibify', mode: 'free' | 'intentional' = 'intentional') {
    setPlayer(player);
    const spotify = createFakeSpotify();
    spotify.play(record, 'spotify:album:sun');
    stops.push(startLocks(spotify, { tickMs: 10 }));
    stops.push(startSheet());
    setMode(mode);
    stops.push(startFullScreen(spotify));
    stops.push(startPlayerMode(spotify, { sidebar: document.createElement('div'), openPanel: () => {}, everyMs: 50 }));
    flushSync();
    return spotify;
  }
  const tools = () => document.querySelector<HTMLElement>('.nib-bar-tools');
  const turntable = () => screen.queryByRole('button', { name: 'Full-screen turntable' });
  const lock = () => tools()?.querySelector<HTMLElement>('.nib-bar-lock') ?? null;

  it.each(['modified', 'original'] as const)('%s Spotify: the turntable sits where Lyrics was, and opens full screen', async (player) => {
    begin(player);
    const lyrics = document.querySelector('[data-testid="lyrics-button"]')!;
    expect(tools()?.nextElementSibling).toBe(lyrics);
    expect(tools()?.parentElement?.className).toBe('main-nowPlayingBar-extraControls');
    expect(document.querySelector('#nibify-full')).toBeNull();
    await fireEvent.click(turntable()!);
    expect(document.querySelector('#nibify-full')).toBeTruthy();
  });

  it('Free or Intentional is seen and changed there, nothing playing; Free is refused while a lock holds', async () => {
    const spotify = begin('modified', 'free');
    if (!spotify.nowPlaying().paused) spotify.togglePlay();
    const mode = () => tools()!.querySelector<HTMLElement>('.nib-bar-mode')!;
    expect(mode().getAttribute('aria-checked')).toBe('false');
    await fireEvent.click(mode());
    expect(locks.mode).toBe('intentional');
    expect(mode().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/asked about the lock/)).toBeTruthy();
    // (the record playing already isn't asked about)
    await new Promise((r) => setTimeout(r, 40));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await lockNow('album')).toBe(true);
    await fireEvent.click(mode());
    expect(locks.mode).toBe('intentional');
    expect(screen.queryByText(/everything just plays/)).toBeNull();
    expect(locks.said).not.toBe('');
  });

  it('nibify mode has neither, and switching to it takes them away', () => {
    begin('nibify');
    expect(tools()).toBeNull();
    setPlayer('original');
    flushSync();
    expect(tools()).toBeTruthy();
    setPlayer('nibify');
    flushSync();
    expect(tools()).toBeNull();
    expect(turntable()).toBeNull();
    expect(lock()).toBeNull();
  });

  it('they come back when React replaces the bar', async () => {
    vi.useFakeTimers();
    try {
      begin('modified');
      const bar = document.querySelector('.main-nowPlayingBar-extraControls')!;
      bar.replaceWith(Object.assign(document.createElement('div'), { className: 'main-nowPlayingBar-extraControls', innerHTML: '<button data-testid="lyrics-button">lyrics</button><button>vol</button>' }));
      expect(tools()).toBeNull();
      vi.advanceTimersByTime(60);
      expect(tools()?.nextElementSibling?.getAttribute('data-testid')).toBe('lyrics-button');
    } finally {
      vi.useRealTimers();
    }
  });

  it("first in Spotify's controls when a bar has no Lyrics button", () => {
    document.querySelector('[data-testid="lyrics-button"]')!.remove();
    begin('original');
    expect(tools()?.parentElement?.firstElementChild).toBe(tools());
  });

  it.each(['modified', 'original'] as const)("%s Spotify: a press on the bar's cover opens the full-screen turntable; with Shift, what Spotify does", async (player) => {
    begin(player);
    const cover = document.querySelector('[data-testid="cover-art-button"]')!;
    const heard = vi.fn();
    // (nibify's own press of Spotify's full-screen button isn't one on the cover)
    const spotifys = (e: Event) => void (cover.contains(e.target as Node) && heard());
    document.body.addEventListener('click', spotifys);
    await fireEvent.click(cover.querySelector('img')!, { shiftKey: true });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(document.querySelector('#nibify-full')).toBeNull();
    await fireEvent.click(cover.querySelector('img')!);
    document.body.removeEventListener('click', spotifys);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(document.querySelector('#nibify-full')).toBeTruthy();
  });

  it('the lock sits after the turntable, the way you listen on its corner', () => {
    begin('original');
    expect([...tools()!.querySelectorAll('button')].slice(0, 4).map((b) => b.getAttribute('aria-label'))).toEqual(['Start the DJ', 'Full-screen turntable', 'Lock this record', 'Intentional listening']);
    expect(tools()!.querySelector('.nib-bar-mode')!.closest('.lock')).toBeTruthy();
  });

  // (the lock dialog: the pop-up's lock half)
  const lockIt = async () => {
    const sheet = await screen.findByRole('dialog', { name: 'Lock Fake Album' });
    await fireEvent.click(within(sheet).getByRole('button', { name: /Lock it/ }));
  };

  it('in Free the lock shows too, opens the lock dialog, and a lock chosen there switches to Intentional', async () => {
    begin('original', 'free');
    expect(screen.queryByRole('dialog')).toBeNull();
    await fireEvent.click(lock()!);
    await lockIt();
    await waitFor(() => expect(lock()!.getAttribute('aria-pressed')).toBe('true'));
    expect(locks.mode).toBe('intentional');
    expect(locks.ask).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull(); // not asked again
  });

  it('in Free, the dialog closed with Not now leaves Free as it was', async () => {
    begin('original', 'free');
    await fireEvent.click(lock()!);
    await fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Not now' }));
    expect(locks.mode).toBe('free');
    expect(locks.lock).toBeNull();
  });

  it('with nothing to lock playing, it says so', async () => {
    const spotify = begin('original', 'free');
    spotify.play([fakeTrack('Loose', 'spotify:album:other')], 'spotify:playlist:mix');
    flushSync();
    await fireEvent.click(lock()!);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tools()!.textContent).toMatch(/Play an album, then lock it/);
  });

  it('in Intentional, the open lock opens the lock dialog, closes once locked, and pressed then says what it does', async () => {
    setLockAsk('after');
    begin('modified');
    expect(lock()!.getAttribute('aria-pressed')).toBe('false');
    const drawn = () => lock()!.querySelector('svg')!.innerHTML;
    const open = drawn();
    await fireEvent.click(lock()!);
    await lockIt();
    await waitFor(() => expect(lock()!.getAttribute('aria-pressed')).toBe('true'));
    expect(lock()!.classList.contains('on')).toBe(true);
    expect(lock()!.getAttribute('aria-label')).toMatch(/Locked/);
    expect(drawn()).not.toBe(open); // the open padlock closes
    // held: a click says what the lock is doing, and opens nothing
    await fireEvent.click(lock()!);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tools()!.textContent).toMatch(/Locked until the record ends\. No skipping/);
  });

  it('shows a lock put on elsewhere (the sidebar, the pop-up) as held too', async () => {
    begin('original');
    await lockNow('album');
    flushSync();
    expect(locks.lock).toBeTruthy();
    expect(lock()!.getAttribute('aria-pressed')).toBe('true');
  });

  it('with the lock asked after it starts, the lock glows, asking, and opens the lock dialog', async () => {
    setLockAsk('after');
    begin('original');
    await waitFor(() => expect(locks.ask).toBeTruthy());
    flushSync();
    expect(lock()!.classList.contains('asking')).toBe(true);
    await fireEvent.click(lock()!);
    await fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Not now' }));
    expect(locks.ask).toBeNull();
    expect(lock()!.classList.contains('asking')).toBe(false);
  });

  // (the theme applied as Spotify would: the bar's own button styling, display: grid !important, once outranked it)
  it("hides Spotify's Lyrics and full-screen buttons in both Spotify modes, found by test id", () => {
    const style = document.createElement('style');
    style.textContent = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
    document.head.appendChild(style);
    try {
      document.body.innerHTML = `<div class="Root__now-playing-bar"><aside data-testid="now-playing-bar"><div class="main-nowPlayingBar-extraControls">
        <button data-testid="lyrics-button">l</button><button data-testid="control-button-queue">q</button><button data-testid="fullscreen-mode-button">f</button></div></aside></div>`;
      const shown = (id: string) => getComputedStyle(document.querySelector(`[data-testid="${id}"]`)!).display;
      for (const modes of ['nibify nib-bar', 'nibify nib-bar nib-modified']) {
        document.body.className = modes;
        expect(shown('lyrics-button')).toBe('none');
        expect(shown('fullscreen-mode-button')).toBe('none');
        expect(shown('control-button-queue')).not.toBe('none');
      }
    } finally {
      style.remove();
      document.body.className = '';
    }
  });
});
