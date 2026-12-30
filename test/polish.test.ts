// The sleep timer, the drop-down's shuffle, find and ＋, full screen's keys and up next, the time over the bar's line,
// and the live player keeping what didn't change.
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { settled } from '../src/lib/player.svelte';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { startSeekTime, timeAt } from '../src/lib/seekTime';
import { FADE_MS, sleep, sleepIn, sleepOff, sleepSaid, sleepText, startSleep } from '../src/lib/sleep.svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import SleepButton from '../src/parts/SleepButton.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const songs = [fakeTrack('Morning', 'spotify:album:sun', 100_000), fakeTrack('Noon', 'spotify:album:sun', 300_000), fakeTrack('Dusk', 'spotify:album:sun', 100_000)];
let stop = () => {};
afterEach(() => {
  stop();
  stop = () => {};
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('the sleep timer', () => {
  const start = () => {
    vi.useFakeTimers();
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    spotify.setVolume(0.8);
    stop = startSleep(spotify);
    return spotify;
  };

  it('fades out, pauses, and puts the volume back', () => {
    const spotify = start();
    sleepIn(15);
    vi.advanceTimersByTime(15 * 60_000 - FADE_MS - 1000);
    expect(spotify.nowPlaying()).toMatchObject({ paused: false, volume: 0.8 });
    vi.advanceTimersByTime(FADE_MS / 2 + 1000);
    expect(spotify.nowPlaying().volume).toBeLessThan(0.5);
    vi.advanceTimersByTime(FADE_MS);
    expect(spotify.nowPlaying()).toMatchObject({ paused: true, volume: 0.8 });
    expect(sleep.at).toBeNull();
  });

  it('stops when the song ends, and another song put on meanwhile gets its volume back', () => {
    const spotify = start();
    sleepIn('song');
    spotify.playTo(96_000);
    vi.advanceTimersByTime(500);
    expect(spotify.nowPlaying().volume).toBeLessThan(0.8);
    spotify.play(songs, 'spotify:album:moon', 2);
    vi.advanceTimersByTime(500);
    expect(spotify.nowPlaying()).toMatchObject({ volume: 0.8, paused: false });
    spotify.playTo(99_500);
    vi.advanceTimersByTime(1000);
    expect(spotify.nowPlaying()).toMatchObject({ paused: true, volume: 0.8 });
  });

  it('with a crossfade, the next song comes before the end of the one before: it stops there, song or record', async () => {
    const spotify = start();
    sleepIn('song');
    spotify.playTo(89_000); // 11 s left, and Spotify is on its way to the next
    vi.advanceTimersByTime(500);
    spotify.play(songs, 'spotify:album:sun', 1);
    vi.advanceTimersByTime(1000);
    expect(spotify.nowPlaying()).toMatchObject({ paused: true, volume: 0.8 });
    expect(sleep.at).toBeNull();

    const all = [...songs, fakeTrack('Something like it', 'spotify:album:other', 100_000)];
    spotify.play(all, 'spotify:album:sun', 1);
    sleepIn('record');
    await vi.advanceTimersByTimeAsync(500);
    spotify.playTo(289_000);
    vi.advanceTimersByTime(500);
    spotify.play(all, 'spotify:album:sun', 2); // (still the record)
    vi.advanceTimersByTime(1000);
    expect(spotify.nowPlaying().paused).toBe(false);
    spotify.playTo(89_000);
    vi.advanceTimersByTime(500);
    spotify.play(all, 'spotify:album:sun', 3);
    vi.advanceTimersByTime(1000);
    expect(spotify.nowPlaying().paused).toBe(true);
  });

  it('turned off in the middle of the fade, the music is as loud as it was', () => {
    const spotify = start();
    sleepIn(15);
    vi.advanceTimersByTime(15 * 60_000 - FADE_MS / 2);
    sleepOff();
    vi.advanceTimersByTime(60_000);
    expect(spotify.nowPlaying()).toMatchObject({ paused: false, volume: 0.8 });
  });

  it('paused already when the time comes, it stays paused', () => {
    const spotify = start();
    sleepIn(15);
    spotify.togglePlay();
    vi.advanceTimersByTime(16 * 60_000);
    expect(spotify.nowPlaying().paused).toBe(true);
  });

  /** the song that's on, to its end */
  const playOut = (spotify: ReturnType<typeof start>) => {
    const { track } = spotify.nowPlaying();
    vi.advanceTimersByTime(500);
    spotify.playTo(track!.durationMs - 500);
    vi.advanceTimersByTime(1000);
  };

  it('stops when the record ends: not between its songs, nor for one you queued', async () => {
    const spotify = start();
    sleepIn('record');
    await vi.advanceTimersByTimeAsync(500);
    expect(sleepSaid(sleep)).toBe('The music stops when this record ends');
    playOut(spotify);
    expect(spotify.nowPlaying()).toMatchObject({ paused: false, volume: 0.8 });
    spotify.play(songs, 'spotify:album:sun', 2);
    await spotify.addToQueue(['spotify:track:guest']);
    playOut(spotify);
    expect(spotify.nowPlaying()).toMatchObject({ paused: false, volume: 0.8 });
    await spotify.removeFromQueue(spotify.queue().queued[0]!.uid);
    vi.advanceTimersByTime(1000);
    expect(spotify.nowPlaying()).toMatchObject({ paused: true, volume: 0.8 });
    expect(sleep.at).toBeNull();
  });

  it('on repeat, the record ends before it starts over', () => {
    const spotify = start();
    spotify.setRepeat('context');
    spotify.play(songs, 'spotify:album:sun', 0);
    sleepIn('record');
    spotify.play(songs, 'spotify:album:sun', 2);
    playOut(spotify);
    expect(spotify.nowPlaying()).toMatchObject({ paused: true, volume: 0.8 });
  });

  it('goes on after you went back a song', async () => {
    const spotify = start();
    spotify.play(songs, 'spotify:album:sun', 1);
    sleepIn('record');
    await vi.advanceTimersByTimeAsync(500);
    spotify.play(songs, 'spotify:album:sun', 0);
    playOut(spotify);
    expect(spotify.nowPlaying().paused).toBe(false);
  });

  it('ends before what Spotify puts on after an album', () => {
    const spotify = start();
    spotify.play([songs[0]!, fakeTrack('Something like it', 'spotify:album:other', 100_000)], 'spotify:album:sun');
    sleepIn('record');
    playOut(spotify);
    expect(spotify.nowPlaying().paused).toBe(true);
  });

  it('with a playlist put on instead, it stops when the song ends, and says so', () => {
    const spotify = start();
    sleepIn('record');
    spotify.play(songs, 'spotify:playlist:mix');
    vi.advanceTimersByTime(500);
    expect(sleepSaid(sleep)).toMatch(/when this song ends/);
  });

  it('offers the end of the record with an album on, not a playlist', async () => {
    const spotify = createFakeSpotify();
    stop = startSleep(spotify);
    spotify.play(songs, 'spotify:playlist:mix');
    render(SleepButton);
    const moon = screen.getByRole('button', { name: 'Sleep timer' });
    await fireEvent.click(moon);
    expect(screen.queryByRole('menuitem', { name: 'When this record ends' })).toBeNull();
    await fireEvent.click(moon);
    spotify.play(songs, 'spotify:album:sun');
    await fireEvent.click(moon);
    await fireEvent.click(screen.getByRole('menuitem', { name: 'When this record ends' }));
    expect(sleep.at).toBe('record');
    sleepOff();
  });

  it('says what is left', () => {
    expect(sleepText({ at: 90_000, now: 0 })).toBe('2');
    expect(sleepSaid({ at: 'song', now: 0 })).toMatch(/when this song ends/);
    expect(sleepSaid({ at: null, now: 0 })).toBe('Sleep timer');
  });

  it('is set and turned off from its menu', async () => {
    stop = startSleep(createFakeSpotify());
    render(SleepButton);
    await fireEvent.click(screen.getByRole('button', { name: 'Sleep timer' }));
    await fireEvent.click(screen.getByRole('menuitem', { name: 'In 30 minutes' }));
    const on = screen.getByRole('button', { name: 'The music stops in 30 min' });
    await fireEvent.click(on);
    await fireEvent.click(screen.getByRole('menuitem', { name: 'Turn it off' }));
    expect(sleep.at).toBeNull();
  });
});

describe('the drop-down', () => {
  const list = Array.from({ length: 60 }, (_, i) => ({ ...fakeTrack(`Song ${i + 1}`, `spotify:album:a${i}`), album: { name: i === 50 ? 'Été' : `Record ${i}`, uri: `spotify:album:a${i}` } }));
  const open = async (nowAt = -1) => {
    const spotify = createFakeSpotify({ playlists: [{ uri: 'spotify:playlist:p', name: 'Mix', songs: list }] });
    if (nowAt >= 0) spotify.play(list, 'spotify:playlist:p', nowAt);
    const onclose = vi.fn();
    render(AlbumDrop, { spotify, uri: 'spotify:playlist:p', onclose });
    await screen.findByText('Song 1');
    return { spotify, onclose };
  };
  const rows = () => [...document.querySelectorAll('.rows .song')].map((r) => r.querySelector('.nm')?.textContent);

  it('finds a song by its name, artist or album, past those drawn so far, accents or not; Esc empties the field first', async () => {
    const { onclose } = await open();
    const field = screen.getByRole('textbox', { name: 'Find a song in Mix' });
    await fireEvent.input(field, { target: { value: 'ete' } });
    expect(rows()).toEqual(['Song 51']);
    await fireEvent.input(field, { target: { value: 'nothing like it' } });
    expect(screen.getByRole('status').textContent).toMatch(/nothing like it/);
    await fireEvent.keyDown(field, { key: 'Escape' });
    expect(rows().length).toBeGreaterThan(10);
    expect(onclose).not.toHaveBeenCalled();
    await fireEvent.keyDown(field, { key: 'Escape' });
    expect(onclose).toHaveBeenCalled();
  });

  it('＋ puts a song in the queue without playing it', async () => {
    const { spotify } = await open();
    await fireEvent.click(screen.getByRole('button', { name: 'Add Song 2 to the queue' }));
    await waitFor(() => expect(spotify.queue().queued.map((e) => e.track.name)).toEqual(['Song 2']));
    expect(spotify.nowPlaying().track).toBeNull();
  });

  it('Shuffle of one that isn’t playing: how it is to be played, on, smart or off; nothing starts, and what plays keeps its own', async () => {
    const { spotify } = await open();
    const mixed = vi.spyOn(spotify, 'playShuffled');
    const smart = vi.spyOn(spotify, 'smartShuffle');
    const shuffle = screen.getByRole('button', { name: 'Shuffle' });
    // (never seen: as Spotify's own Play has a playlist)
    expect(shuffle.title).toBe('Shuffle is on');
    await fireEvent.click(shuffle);
    expect(shuffle.title).toBe('Smart Shuffle is on');
    await fireEvent.click(shuffle);
    expect(shuffle.getAttribute('aria-pressed')).toBe('false');
    await fireEvent.click(shuffle);
    await fireEvent.click(shuffle);
    expect(spotify.nowPlaying()).toMatchObject({ shuffle: false, track: null });
    await fireEvent.click(screen.getByRole('button', { name: /Play playlist/ }));
    await waitFor(() => expect(spotify.nowPlaying()).toMatchObject({ shuffle: true, contextUri: 'spotify:playlist:p' }));
    expect(mixed).toHaveBeenCalledWith('spotify:playlist:p', { asSpotify: false });
    await waitFor(() => expect(smart).toHaveBeenCalled(), { timeout: 3000 });
    await waitFor(() => expect(shuffle.title).toBe('Smart Shuffle is on'));
  });

  it("Shuffle follows the player's bar, and Continue turns it off", async () => {
    const { spotify } = await open(3);
    await spotify.setShuffle(true);
    spotify.togglePlay();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Shuffle' }).getAttribute('aria-pressed')).toBe('true'));
    await fireEvent.click(await screen.findByRole('button', { name: /Continue/ }));
    await waitFor(() => expect(spotify.nowPlaying()).toMatchObject({ shuffle: false, paused: false }));
    expect(spotify.nowPlaying().track?.name).toBe('Song 4');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Shuffle' }).getAttribute('aria-pressed')).toBe('false'));
  });

  it('Shuffle is off for a record with one song, there where it was', async () => {
    const spotify = createFakeSpotify({ albums: [{ uri: 'spotify:album:one', name: 'Single', artists: [{ name: 'Band', uri: 'spotify:artist:b' }], coverUrl: null, songs: [{ ...fakeTrack('Only', 'spotify:album:one'), n: 1, disc: 1 }] }] } as any);
    render(AlbumDrop, { spotify, uri: 'spotify:album:one', name: 'Single', cover: null, onclose: () => {} } as any);
    await screen.findByText('Only');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Play album/ }).disabled).toBe(false);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Shuffle' }).disabled).toBe(true);
  });

  it('pressing the album art goes to the playing song, drawn yet or not', async () => {
    await open(55);
    await fireEvent.click(screen.getByRole('button', { name: 'Go to the song playing' }));
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/Song 56/));
  });
});

describe('full screen', () => {
  const open = () => {
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    stop = startFullScreen(spotify, { tickMs: 10 });
    openFullScreen();
    return spotify;
  };
  const key = (k: string, el: Element | Window = document.activeElement!) => fireEvent.keyDown(el, { key: k });

  it('Space plays and pauses, the arrows wind and turn the volume, M mutes, L likes', async () => {
    const spotify = open();
    await key(' ');
    expect(spotify.nowPlaying().paused).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Now playing' })).toBeTruthy(); // (✕ has the focus: not pressed)
    await key('ArrowRight');
    expect(spotify.nowPlaying().positionMs).toBe(5000);
    await key('ArrowLeft');
    expect(spotify.nowPlaying().positionMs).toBe(0);
    spotify.setVolume(0.5);
    await waitFor(() => expect((screen.getByRole('slider', { name: 'Volume' }) as HTMLInputElement).value).toBe('50'));
    await key('ArrowUp');
    expect(spotify.nowPlaying().volume).toBeCloseTo(0.55);
    await key('m');
    expect(spotify.nowPlaying().muted).toBe(true);
    await key('l');
    await waitFor(() => expect(spotify.nowPlaying().liked).toBe(true));
  });

  it('a slider keeps its own arrows, and Ctrl’s shortcuts are left alone', async () => {
    const spotify = open();
    await key('ArrowRight', screen.getByRole('slider', { name: 'Volume' }));
    await fireEvent.keyDown(window, { key: 'l', ctrlKey: true });
    expect(spotify.nowPlaying()).toMatchObject({ positionMs: 0, liked: false });
  });

  it('says what plays next, and a press plays it', async () => {
    const spotify = open();
    await fireEvent.click(screen.getByTitle('Play it now'));
    await waitFor(() => expect(spotify.nowPlaying().track?.name).toBe('Noon'));
  });
});

describe("the bar's line", () => {
  it('knows the time under the pointer', () => {
    expect(timeAt(150, { left: 100, width: 100 }, 200_000)).toBe(100_000);
    expect(timeAt(50, { left: 100, width: 100 }, 200_000)).toBe(0);
    expect(timeAt(900, { left: 100, width: 100 }, 200_000)).toBe(200_000);
  });

  it('shows it over the line, and takes it away', async () => {
    document.body.innerHTML = '<div class="Root__now-playing-bar"><div data-testid="playback-progressbar"></div></div><p></p>';
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    stop = startSeekTime(spotify);
    await fireEvent.pointerOver(document.querySelector('[data-testid="playback-progressbar"]')!);
    expect(document.querySelector('.nib-seek-time')?.textContent).toBe('0:00');
    await fireEvent.pointerOver(document.querySelector('p')!);
    expect(document.querySelector('.nib-seek-time')).toBeNull();
  });

  it("hides Spotify's own time over the line, drawn somewhere outside the bar, and lets go of it after", async () => {
    vi.useRealTimers();
    document.body.innerHTML =
      '<div class="Root"><div class="Root__now-playing-bar"><i data-testid="playback-position">0:46</i><div data-testid="playback-progressbar"></div></div><b id="far">1:21</b></div><p></p>';
    const at = (el: Element, left: number, top: number, width: number, height: number) => (el.getBoundingClientRect = () => new DOMRect(left, top, width, height));
    const line = document.querySelector('[data-testid="playback-progressbar"]')!;
    at(line, 0, 100, 600, 12);
    at(document.querySelector('i')!, 0, 90, 50, 17);
    at(document.querySelector('#far')!, 300, 10, 40, 17);
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    stop = startSeekTime(spotify);
    await fireEvent.pointerOver(line);
    document.body.insertAdjacentHTML('beforeend', '<div id="layer"><div id="tip"><span>1:21</span></div></div>');
    const [layer, tip, text] = ['#layer', '#tip', '#tip span'].map((s) => document.querySelector<HTMLElement>(s)!);
    at(layer!, 0, 0, 900, 700);
    at(tip!, 290, 70, 44, 25);
    at(text!, 296, 74, 30, 17);
    await waitFor(() => expect(tip!.dataset.nibTheirTime).toBe(''));
    expect(document.querySelectorAll('[data-nib-their-time]')).toHaveLength(1);
    await fireEvent.pointerOver(document.querySelector('p')!);
    await waitFor(() => expect(tip!.dataset.nibTheirTime).toBeUndefined());
  });

  it('the next song starting while you point: its own time, at the same place', async () => {
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    document.body.innerHTML = '<div class="Root__now-playing-bar"><div data-testid="playback-progressbar"></div></div>';
    const line = document.querySelector('[data-testid="playback-progressbar"]')!;
    line.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, width: 100, height: 4 }) as DOMRect;
    stop = startSeekTime(spotify);
    fireEvent(line, new MouseEvent('pointerover', { bubbles: true, clientX: 50 }));
    expect(document.querySelector('.nib-seek-time')?.textContent).toBe('0:50');
    spotify.play(songs, 'spotify:album:sun', 1);
    expect(document.querySelector('.nib-seek-time')?.textContent).toBe('2:30');
  });
});

describe('the live player', () => {
  it('keeps the song in hand while it is the same, and everything while nothing moved', () => {
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:sun');
    const a = structuredClone(spotify.nowPlaying());
    const same = structuredClone(a);
    expect(settled(a, same)).toBe(a);
    const on = settled(a, { ...same, positionMs: 5 });
    expect(on).not.toBe(a);
    expect(on.track).toBe(a.track);
    expect(settled(a, { ...same, liked: !a.liked }).liked).toBe(!a.liked);
  });
});
