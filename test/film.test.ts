// A song's music video in nibify's full screen: Spotify's own video, lifted over everything, and put back.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { bigViewUp, filmOn, filmReport, leaveBigView, songSwitch, startLeavingBigView, turnFilmOff } from '../src/lib/film';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { settings } from '../src/lib/settings.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

function video(into: string, over: Record<string, unknown> = {}): HTMLVideoElement {
  const v = document.createElement('video');
  for (const [k, value] of Object.entries({ readyState: 4, videoWidth: 1280, videoHeight: 720, duration: 210, muted: false, currentSrc: 'blob:x', ...over })) Object.defineProperty(v, k, { configurable: true, value });
  document.querySelector(into)!.append(v);
  return v;
}
// (Spotify's big view is waited for first)
const LIFT = { timeout: 3500 };
// (jsdom knows no popovers: to it they're all hidden)
const film = () => document.querySelector('.film');
const song = [fakeTrack('Morning', 'spotify:album:sun', 100_000), fakeTrack('Noon', 'spotify:album:sun', 100_000)];

describe('a music video in full screen', () => {
  let stop = () => {};
  let spotify: ReturnType<typeof createFakeSpotify>;
  const pressed = vi.fn();
  beforeEach(() => {
    pressed.mockClear();
    document.body.innerHTML = '<div class="Root__main-view"><div class="VideoPlayer__container"></div></div><div class="Root__right-sidebar"><div class="nib-np-switch"><button>Switch to video</button></div></div>';
    document.querySelector('.nib-np-switch button')!.addEventListener('click', pressed);
    spotify = createFakeSpotify();
    spotify.play(song, 'spotify:album:sun');
    stop = startFullScreen(spotify, { tickMs: 10 });
  });
  afterEach(() => {
    stop();
    document.body.innerHTML = '';
  });

  it('a Canvas, a silent preview and a video not there yet are none', () => {
    video('.Root__right-sidebar', { duration: 7, muted: true });
    video('.Root__main-view', { duration: 30, muted: true });
    video('.VideoPlayer__container', { readyState: 0 });
    expect(filmOn()).toBeNull();
    const v = video('.VideoPlayer__container');
    expect(filmOn()).toBe(v);
  });

  it('takes the window as full screen opens; Esc turns it off and is back to the record', async () => {
    const v = video('.VideoPlayer__container');
    openFullScreen();
    await waitFor(() => expect(film()).toBeTruthy(), LIFT);
    expect(v.classList.contains('nib-film')).toBe(true);
    // (the view it's in isn't put to sleep: it wouldn't be drawn)
    expect(document.querySelector('.Root__main-view')!.classList.contains('nib-asleep')).toBe(false);
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(film()).toBeNull();
    expect(v.classList.contains('nib-film')).toBe(false);
    expect(v.hasAttribute('popover')).toBe(false);
    expect(screen.getByRole('dialog', { name: 'Now playing' })).toBeTruthy();
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('is asked for, and turned off, with Spotify’s own switch', async () => {
    openFullScreen();
    await fireEvent.click(await screen.findByRole('button', { name: 'Music video' }));
    expect(pressed).toHaveBeenCalledTimes(1);
    video('.VideoPlayer__container');
    await waitFor(() => expect(film()).toBeTruthy(), LIFT);
    await fireEvent.click(screen.getByRole('button', { name: 'Back to the record', hidden: true }));
    expect(pressed).toHaveBeenCalledTimes(2);
    expect(film()).toBeNull();
  });

  it('its button tells that the video is coming, and is pressed once', async () => {
    openFullScreen();
    const button = await screen.findByRole('button', { name: 'Music video' });
    await fireEvent.click(button);
    expect(button.getAttribute('aria-busy')).toBe('true');
    await fireEvent.click(button);
    expect(pressed).toHaveBeenCalledTimes(1);
    video('.VideoPlayer__container');
    document.querySelector<HTMLElement>('.Root__main-view')!.style.display = 'none';
    await waitFor(() => expect(filmReport()).toMatch(/after the press: the video \d+ ms, its view \d+ ms/));
    expect(button.getAttribute('aria-busy')).toBe('false');
  });

  it('between two videos the screen is held for the next one', async () => {
    const v = video('.VideoPlayer__container');
    openFullScreen();
    await waitFor(() => expect(film()).toBeTruthy(), LIFT);
    v.remove();
    await waitFor(() => expect(film()!.classList.contains('gap')).toBe(true));
    const next = video('.VideoPlayer__container');
    await waitFor(() => expect(next.classList.contains('nib-film')).toBe(true));
    expect(film()!.classList.contains('gap')).toBe(false);
    expect(v.classList.contains('nib-film')).toBe(false);
    // (none came: back to the record)
    next.remove();
    await waitFor(() => expect(film()).toBeNull(), { timeout: 2500 });
  });

  it('a next song with no video at all: back to the record sooner; one Spotify still has a video on for: held', async () => {
    const v = video('.VideoPlayer__container');
    openFullScreen();
    await waitFor(() => expect(film()).toBeTruthy(), LIFT);
    const button = document.querySelector('.nib-np-switch button')!;
    button.textContent = 'Switch to audio';
    v.remove();
    spotify.next();
    await new Promise((r) => setTimeout(r, 1700));
    expect(film()).toBeTruthy();
    button.remove();
    await waitFor(() => expect(film()).toBeNull(), { timeout: 600 });
  });

  it('no button for a song without one', () => {
    document.querySelector('.nib-np-switch')!.remove();
    openFullScreen();
    expect(screen.queryByRole('button', { name: 'Music video' })).toBeNull();
  });

  it('Spotify’s way back is found by what it’s called, wherever it is', async () => {
    document.querySelector('.nib-np-switch')!.remove();
    document.querySelector('.Root__main-view')!.insertAdjacentHTML('beforeend', '<button aria-label="Full screen video"></button><button aria-label="Switch to audio"></button>');
    const v = video('.VideoPlayer__container');
    songSwitch()!.addEventListener('click', () => (pressed(), v.remove()));
    expect(await turnFilmOff(spotify, 100)).toBe(true);
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(filmReport()).toContain('Switch to audio');
  });

  it('with no switch of Spotify’s: the song it stands for is played, from where the video was', async () => {
    document.querySelector('.nib-np-switch')!.remove();
    const album = { uri: 'spotify:album:sun', name: 'Sun', artists: [], coverUrl: null, songs: song } as never;
    spotify = createFakeSpotify({ albums: [album] });
    spotify.play([{ ...song[1]!, uri: 'spotify:track:film', name: 'Noon (Official Video)', isVideo: true }], 'spotify:album:sun');
    spotify.seek(40_000);
    video('.VideoPlayer__container');
    expect(await turnFilmOff(spotify, 100)).toBe(true);
    expect([spotify.nowPlaying().track?.uri, spotify.nowPlaying().positionMs]).toEqual([song[1]!.uri, 40_000]);
  });

  // (Spotify's row in its big view, as in the owner's picture: … ⛶ and its way out, the last)
  const big = (label = '') => {
    const main = document.querySelector<HTMLElement>('.Root__main-view')!;
    main.style.display = 'none';
    document.querySelector('.Root__right-sidebar')!.innerHTML = `<div><button aria-label="Lyrics"></button><button>Switch to video</button><button aria-label="More"></button><button aria-label="Enter Full screen"></button><button id="out" aria-label="${label}"></button></div>`;
    const out = document.querySelector('#out')!;
    out.addEventListener('click', () => (pressed(), (main.style.display = '')));
  };
  it('Spotify’s big view is put away once the video is over: the page you were on again', async () => {
    const off = startLeavingBigView(spotify, { everyMs: 10, restMs: 40 });
    const v = video('.VideoPlayer__container');
    big('Minimize Now Playing view');
    await new Promise((r) => setTimeout(r, 90));
    expect(pressed).not.toHaveBeenCalled();
    v.remove();
    await waitFor(() => expect(bigViewUp()).toBe(false));
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(filmReport()).toContain('put away by "Minimize Now Playing view"');
    // (opened by you after, with no video: yours)
    big();
    await new Promise((r) => setTimeout(r, 90));
    expect(bigViewUp()).toBe(true);
    off();
  });
  it('is watched in Spotify’s big view: full screen steps aside for it, and is back when it’s off', async () => {
    const full = () => document.querySelector('.full')!;
    const main = document.querySelector<HTMLElement>('.Root__main-view')!;
    document.querySelector('.Root__right-sidebar')!.insertAdjacentHTML('beforeend', '<button aria-label="Expand Now Playing view"></button>');
    // (Spotify's own answer to it, which nibify's full screen has else)
    document.querySelector('[aria-label^="Expand"]')!.addEventListener('click', () => (main.style.display = 'none'));
    const v = video('.Root__right-sidebar');
    openFullScreen();
    await waitFor(() => expect(full().classList.contains('aside')).toBe(true), LIFT);
    // (Spotify's own Switch to audio is there for it)
    expect(screen.queryByRole('button', { name: 'Back to the record', hidden: true })).toBeNull();
    expect(v.classList.contains('nib-film')).toBe(false);
    expect(film()).toBeNull();
    expect(document.body.classList.contains('nib-full')).toBe(false);
    // (Spotify has the page hidden: nothing of it is laid out meanwhile)
    expect([...document.querySelectorAll('.nib-asleep')]).toEqual([main]);
    // (its keys are Spotify's)
    const was = spotify.nowPlaying().paused;
    await fireEvent.keyDown(window, { key: ' ' });
    expect(spotify.nowPlaying().paused).toBe(was);
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(full().classList.contains('aside')).toBe(false);
    expect(document.body.classList.contains('nib-full')).toBe(true);
    expect(pressed).toHaveBeenCalledTimes(1);
  });
  it('Spotify’s own Switch to audio pressed there: the record at once, and it stays, however long Spotify takes', async () => {
    const main = document.querySelector<HTMLElement>('.Root__main-view')!;
    const v = video('.Root__right-sidebar');
    main.style.display = 'none';
    openFullScreen();
    await waitFor(() => expect(document.querySelector('.full.aside')).toBeTruthy());
    main.insertAdjacentHTML('beforebegin', '<div class="Root__cinema-view"><button>Switch to audio</button></div>');
    await fireEvent.click(document.querySelector('.Root__cinema-view button')!);
    await new Promise((r) => setTimeout(r, 50));
    expect(document.querySelector('.full.aside')).toBeNull();
    expect(document.body.classList.contains('nib-full')).toBe(true);
    // (the song has another address before its video is down)
    spotify.next();
    await new Promise((r) => setTimeout(r, 400));
    expect(document.querySelector('.full.aside')).toBeNull();
    v.remove();
    await new Promise((r) => setTimeout(r, 400));
    expect(document.querySelector('.full.aside')).toBeNull();
  });
  it('… and with the turntable closed: your page at once, that view put away behind it', async () => {
    const off = startLeavingBigView(spotify, { everyMs: 10 });
    const main = document.querySelector<HTMLElement>('.Root__main-view')!;
    const v = video('.VideoPlayer__container');
    main.style.display = 'none';
    main.insertAdjacentHTML('beforebegin', '<div class="Root__cinema-view"><button>Switch to audio</button><button id="less" aria-label="Minimize Now Playing view"></button></div>');
    const less = vi.fn(() => ((main.style.display = ''), document.querySelector('.Root__cinema-view')!.remove()));
    document.querySelector('#less')!.addEventListener('click', less);
    await fireEvent.click(document.querySelector('.Root__cinema-view button')!);
    await new Promise((r) => setTimeout(r, 30));
    expect(document.body.classList.contains('nib-back')).toBe(true);
    // (Spotify first: the video is off before its view goes)
    expect(less).not.toHaveBeenCalled();
    v.remove();
    await waitFor(() => expect(less).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(document.body.classList.contains('nib-back')).toBe(false), LIFT);
    off();
  });
  it('asked for, only what shows it wakes: not the page with all its covers, which Spotify is about to hide', async () => {
    const [main, panel] = ['.Root__main-view', '.Root__right-sidebar'].map((s) => document.querySelector(s)!);
    settings.fullCanvas = 'off';
    openFullScreen();
    const button = await screen.findByRole('button', { name: 'Music video' });
    await waitFor(() => expect(panel!.classList.contains('nib-asleep')).toBe(true));
    await fireEvent.click(button);
    await waitFor(() => expect(panel!.classList.contains('nib-asleep')).toBe(false));
    expect(main!.classList.contains('nib-asleep')).toBe(true);
  });
  it('… and gives way for good when you put that view away yourself, the video still on', async () => {
    const main = document.querySelector<HTMLElement>('.Root__main-view')!;
    video('.Root__right-sidebar');
    main.style.display = 'none';
    openFullScreen();
    await waitFor(() => expect(document.querySelector('.full.aside')).toBeTruthy());
    main.style.display = '';
    await waitFor(() => expect(document.querySelector('#nibify-full')).toBeNull(), LIFT);
    expect(document.body.classList.contains('nib-watch')).toBe(false);
  });
  describe('its big view after the video', () => {
    let main: HTMLElement;
    const view = (html: string) => {
      main = document.querySelector<HTMLElement>('.Root__main-view')!;
      main.style.display = 'none';
      document.body.insertAdjacentHTML('beforeend', `<div class="Root__cinema-view">${html}</div>`);
      return document.querySelector<HTMLElement>('.Root__cinema-view')!;
    };
    const whole = '<button aria-label="Enter Full screen"></button>';
    it('is never left by Spotify’s whole screen; its way out comes as the mouse moves over it', async () => {
      const v = view(whole);
      v.querySelector('button')!.addEventListener('click', pressed);
      v.addEventListener('mousemove', () => v.querySelector('#out') ?? v.insertAdjacentHTML('beforeend', '<button id="out" aria-label="Minimize Now Playing view"></button>'));
      v.addEventListener('click', (e) => (e.target as Element).id === 'out' && (main.style.display = ''));
      expect(await leaveBigView(100, spotify)).toBe(true);
      expect(pressed).not.toHaveBeenCalled();
    });
    it('with no way out at all, a page is opened, which closes it; the one you were on', async () => {
      view(whole).querySelector('button')!.addEventListener('click', pressed);
      document.querySelector('.Root__right-sidebar')!.innerHTML = '';
      spotify.navigate('/album/x');
      const off = spotify.onNavigate((to) => to === '/' && (main.style.display = ''));
      expect(await leaveBigView(60, spotify)).toBe(true);
      expect(spotify.location()).toBe('/album/x');
      expect(pressed).not.toHaveBeenCalled();
      off();
    });
    it('stays under the turntable while the song’s video can be had again, and goes as full screen closes', async () => {
      const off = startLeavingBigView(spotify, { everyMs: 10, restMs: 30 });
      const v = view('<button aria-label="Minimize Now Playing view"></button>');
      v.querySelector('button')!.addEventListener('click', () => (pressed(), (main.style.display = '')));
      const film = video('.Root__cinema-view');
      openFullScreen();
      await waitFor(() => expect(document.querySelector('.full.aside')).toBeTruthy());
      document.querySelector('.nib-np-switch button')!.addEventListener('click', () => film.remove());
      await fireEvent.keyDown(window, { key: 'Escape' });
      await new Promise((r) => setTimeout(r, 150));
      expect(bigViewUp()).toBe(true);
      pressed.mockClear();
      await fireEvent.keyDown(window, { key: 'Escape' });
      // (your page at once, and Spotify's view gone behind it)
      expect(main.style.display).toBe('');
      await waitFor(() => expect(bigViewUp()).toBe(false));
      // (all of it over, or the next one finds it at it still)
      await waitFor(() => expect(document.body.classList.contains('nib-back')).toBe(false), LIFT);
      off();
    });
  });
  it('… in any language: the last of the row its video switch is in; and what it tried is said when it stays', async () => {
    big('Liten visning');
    expect(await leaveBigView(50)).toBe(true);
    document.querySelector<HTMLElement>('.Root__main-view')!.style.display = 'none';
    document.querySelector('.Root__right-sidebar')!.innerHTML = '';
    expect(await leaveBigView(50)).toBe(false);
    expect(filmReport()).toContain('NOT put away (tried: nothing');
  });
});
