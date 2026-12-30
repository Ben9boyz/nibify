// Nibify's full-screen player (#10) against the fake Spotify: how it opens and closes, the turntable, and the words.
import Deck from '../src/parts/Deck.svelte';
import { flushSync } from 'svelte';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { lineAt } from '../src/lib/lyrics';
import { loadSettings, setArm, setDeck, setSleeveOver, settings } from '../src/lib/settings.svelte';
import type { Lyrics } from '../src/spotify/adapter';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const songs = [fakeTrack('Morning', 'spotify:album:sun', 100_000), fakeTrack('Noon', 'spotify:album:sun', 300_000), fakeTrack('Dusk', 'spotify:album:sun', 100_000)];
const SYNCED: Lyrics = {
  synced: true,
  provider: 'Musixmatch',
  lines: [
    { ms: 0, text: 'Here comes the light' },
    { ms: 10_000, text: 'over the hill' },
    { ms: 20_000, text: '' },
    { ms: 30_000, text: 'and it stays' },
  ],
};

const dialog = () => screen.queryByRole('dialog', { name: 'Now playing' });
const words = () => within(screen.getByRole('region', { name: 'Lyrics' }));

function setup(lyrics: Record<string, Lyrics | null | 'fails'> = {}, from = 0) {
  const spotify = createFakeSpotify({ lyrics });
  spotify.play(songs, 'spotify:album:sun', from);
  const stop = startFullScreen(spotify, { tickMs: 10 });
  return { spotify, stop };
}

let stop = () => {};
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

describe('the full-screen player', () => {
  it('opens from the sidebar (openFullScreen) and from Spotify’s own full-screen button, which also closes it', () => {
    const s = setup();
    stop = s.stop;
    expect(dialog()).toBeNull();
    openFullScreen();
    expect(dialog()).toBeTruthy();
    expect(document.body.classList.contains('nib-full')).toBe(true);
    s.spotify.pressFullScreen();
    expect(dialog()).toBeNull();
    s.spotify.pressFullScreen();
    expect(dialog()).toBeTruthy();
  });

  it('shows the song on a turning record, and pausing stops it', async () => {
    stop = setup().stop;
    openFullScreen();
    expect(screen.getByRole('heading', { name: 'Morning' })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Fake Album by The Fakes, turning on the turntable/ })).toBeTruthy();
    expect(document.querySelector('.full .vinyl.on')).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(document.querySelector('.full .vinyl.on')).toBeNull();
  });

  it('an album that could not be read is asked for again: the needle finds its place', async () => {
    vi.useFakeTimers();
    try {
      const s = setup();
      stop = s.stop;
      vi.spyOn(s.spotify, 'album').mockRejectedValueOnce(new Error('offline'));
      openFullScreen();
      await vi.advanceTimersByTimeAsync(1000);
      expect(document.querySelector('.full .segs')).toBeNull();
      await vi.advanceTimersByTimeAsync(4000);
      expect(document.querySelector('.full .segs')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('closes with Esc, the page behind it staying', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    spotify.play(songs, 'spotify:album:sun');
    stop = startFullScreen(spotify);
    spotify.navigate('/album/sun');
    openFullScreen();
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(dialog()).toBeNull();
    expect(spotify.location()).toBe('/album/sun');
  });

  it('closes with ✕, not with a press on the song or on the empty room', async () => {
    stop = setup().stop;
    openFullScreen();
    await fireEvent.click(screen.getByRole('heading', { name: 'Morning' }));
    expect(dialog()).toBeTruthy();
    await fireEvent.click(dialog()!);
    expect(dialog()).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Close full screen' }));
    expect(dialog()).toBeNull();
  });

  it('gives the focus back where it was', async () => {
    stop = setup().stop;
    const before = document.createElement('button');
    document.body.appendChild(before);
    before.focus();
    openFullScreen();
    // (the view itself: on its ✕, opened by a key, there was a ring round that each time)
    expect(document.activeElement).toBe(dialog());
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(before);
  });

  it('places the song on its record: the arm crosses it, and with no words its songs are there to drop the needle on; no counting beside them', async () => {
    const { spotify, stop: s } = setup({}, 1);
    stop = s;
    spotify.seek(150_000);
    openFullScreen();
    // Morning done (100 s) + half of Noon (150 s) of 500 s: halfway across, 12° + 0.5 × 18°
    await waitFor(() => expect(document.querySelector('.full .arm')?.getAttribute('data-angle')).toBe('21'));
    expect(screen.queryByText(/of 3|left on this|now spinning/i)).toBeNull();
    await fireEvent.click(await screen.findByTitle('Play Dusk'));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Dusk' })).toBeTruthy());
  });

  it("while a playlist plays, its queue is there, and a song pressed plays on in the playlist", async () => {
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:playlist:mix');
    stop = startFullScreen(spotify, { tickMs: 10 });
    openFullScreen();
    await fireEvent.click(await screen.findByTitle('Play Dusk'));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Dusk' })).toBeTruthy());
    expect(spotify.nowPlaying().contextUri).toBe('spotify:playlist:mix');
  });

  it("beside the record: the words, or the queue (a record in its order: all its songs), as you left it", async () => {
    const { spotify, stop: s } = setup({ [songs[0]!.uri]: SYNCED });
    stop = s;
    openFullScreen();
    expect(await screen.findByText('Here comes the light')).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Queue' }));
    expect(screen.queryByText('Here comes the light')).toBeNull();
    await fireEvent.click(within(await screen.findByRole('list', { name: /^(On this record|Now and next)$/ })).getByTitle('Play Dusk'));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Dusk' })).toBeTruthy());
    expect(spotify.stored('nibify:full-side')).toBe('queue');
  });

  it('… or neither: the one that’s on, pressed again, goes away, and stays so; the other brings it back', async () => {
    const { spotify, stop: s } = setup({ [songs[0]!.uri]: SYNCED });
    stop = s;
    openFullScreen();
    await screen.findByText('Here comes the light');
    await fireEvent.click(screen.getByRole('button', { name: 'Lyrics' }));
    await waitFor(() => expect(document.querySelector('.side')).toBeNull());
    expect(document.querySelector('.stage.alone')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lyrics' }).getAttribute('aria-pressed')).toBe('false');
    expect(spotify.stored('nibify:full-side')).toBe('none');
    await fireEvent.click(screen.getByRole('button', { name: 'Queue' }));
    await waitFor(() => expect(document.querySelector('.side')).toBeTruthy());
  });

  it('another record is chosen without leaving: found by name, played, and Esc puts them back first', async () => {
    const { spotify, stop: s } = setup();
    stop = s;
    vi.spyOn(spotify, 'shelf').mockResolvedValue({ albums: [{ uri: 'spotify:album:x', name: 'Ørsted', by: 'Åse', imageUrl: null }, { uri: 'spotify:album:y', name: 'Other', by: 'B', imageUrl: null }], playlists: [] });
    const plays = vi.spyOn(spotify, 'playAlbum').mockResolvedValue();
    vi.spyOn(spotify, 'album').mockResolvedValue({ uri: 'spotify:album:x', name: 'Ørsted', artists: [], coverUrl: null, songs: [{ uri: 'spotify:track:one', name: 'One', disc: 1, n: 1, durationMs: 1000, artists: [], album: { uri: 'spotify:album:x', name: 'Ørsted' } }] } as never);
    await spotify.setShuffle(false);
    const toggles = vi.spyOn(spotify, 'togglePlay');
    openFullScreen();
    await fireEvent.click(screen.getByRole('button', { name: 'Choose another record' }));
    const field = screen.getByRole('textbox', { name: 'Find an album or a playlist' });
    // (Space and the letters are the search's there, not the player's)
    await fireEvent.keyDown(field, { key: ' ' });
    expect(toggles).not.toHaveBeenCalled();
    await fireEvent.keyDown(field, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Find an album or a playlist' })).toBeNull());
    expect(document.querySelector('.full')).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Choose another record' }));
    const again = screen.getByRole('textbox', { name: 'Find an album or a playlist' });
    // (the arrows flip through them, the wheel too; Enter would take up the one in front)
    expect(await screen.findByTitle('Look at Ørsted')).toBeTruthy();
    await fireEvent.keyDown(again, { key: 'ArrowDown' });
    expect(screen.getByTitle('Look at Other')).toBeTruthy();
    await fireEvent.wheel(document.querySelector('.crate')!, { deltaY: -100 });
    expect(screen.getByTitle('Look at Ørsted')).toBeTruthy();
    // (one behind it comes to the front first)
    await fireEvent.click(screen.getByTitle('Other'));
    expect(plays).not.toHaveBeenCalled();
    expect(screen.getByTitle('Look at Other')).toBeTruthy();
    await fireEvent.input(again, { target: { value: 'orsted' } });
    await waitFor(() => expect(screen.queryByTitle('Look at Other')).toBeNull());
    await fireEvent.click(await screen.findByTitle('Look at Ørsted'));
    // (in your hands: its songs, and nothing played yet; put back, the crate is as it was)
    const held = await screen.findByRole('group', { name: 'Ørsted, the record' });
    expect(await within(held).findByTitle('Play One')).toBeTruthy();
    expect(plays).not.toHaveBeenCalled();
    await fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Ørsted, the record' })).toBeNull());
    await fireEvent.click(await screen.findByTitle('Look at Ørsted'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Play Ørsted' }));
    expect(plays).toHaveBeenCalledWith('spotify:album:x', 'spotify:track:one');
    expect(screen.queryByTitle('Look at Ørsted')).toBeNull();
  });

  it('nothing on: neither words nor queue, but a record to choose, which is laid on the empty deck as it begins', async () => {
    const spotify = createFakeSpotify({ albums: [{ uri: 'spotify:album:sun', name: 'Sun', artists: [], coverUrl: null, songs: songs.map((t, i) => ({ ...t, disc: 1, n: i + 1 })) } as never] });
    vi.spyOn(spotify, 'shelf').mockResolvedValue({ albums: [{ uri: 'spotify:album:sun', name: 'Sun', by: 'The Fakes', imageUrl: null }], playlists: [] });
    vi.spyOn(spotify, 'playAlbum').mockImplementation(async () => void spotify.play(songs, 'spotify:album:sun', 0));
    stop = startFullScreen(spotify, { tickMs: 10 });
    openFullScreen();
    expect(screen.queryByRole('region', { name: /Lyrics|Queue/ })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Beside the record' })).toBeNull();
    const stage = document.querySelector('.full .stage')!;
    expect(stage.classList.contains('alone')).toBe(true);
    await fireEvent.click(screen.getByRole('button', { name: 'Choose a record' }));
    // (the turntable makes way for the crate)
    await waitFor(() => expect(stage.classList.contains('alone')).toBe(false));
    expect(screen.queryByRole('button', { name: 'Fits this song' })).toBeNull();
    await fireEvent.click(await screen.findByTitle('Look at Sun'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Play Sun' }));
    await waitFor(() => expect(document.querySelector('.full .held')).toBeNull(), { timeout: 4000 });
    expect(screen.getByRole('heading', { name: 'Morning' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Lyrics' })).toBeTruthy();
  });

  it('the crate opens on what fits the song each time, and a search from there looks through everything', async () => {
    const { spotify, stop: s } = setup();
    stop = s;
    const rec = (id: string) => ({ uri: `spotify:album:${id}`, name: id, by: 'B', imageUrl: 'https://x/' + id });
    vi.spyOn(spotify, 'shelf').mockResolvedValue({ albums: [rec('Calm'), rec('Loud')], playlists: [] });
    const song = spotify.nowPlaying().track!.uri;
    spotify.store('accueil:moods', JSON.stringify({ items: { [song]: ['Intense'], 'spotify:album:Calm': ['Chill'], 'spotify:album:Loud': ['Intense'] } }));
    openFullScreen();
    await fireEvent.click(screen.getByRole('button', { name: 'Choose another record' }));
    const fits = () => screen.getByRole('button', { name: 'Fits this song' }).getAttribute('aria-pressed');
    expect(fits()).toBe('true');
    expect(await screen.findByTitle('Look at Loud')).toBeTruthy();
    await fireEvent.input(screen.getByRole('textbox', { name: 'Find an album or a playlist' }), { target: { value: 'calm' } });
    expect(await screen.findByTitle('Look at Calm')).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Albums' }));
    expect(fits()).toBe('false');
    await fireEvent.click(screen.getByRole('button', { name: 'Put them back' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Choose another record' }));
    expect(fits()).toBe('true');
  });

  it('Play next puts a record after the song, before what is queued, and leaves the crate open', async () => {
    const { spotify, stop: s } = setup();
    stop = s;
    const songs = ['a', 'b'].map((id) => ({ uri: `spotify:track:${id}` }));
    vi.spyOn(spotify, 'shelf').mockResolvedValue({ albums: [{ uri: 'spotify:album:x', name: 'Ørsted', by: 'Åse', imageUrl: null }], playlists: [] });
    vi.spyOn(spotify, 'album').mockResolvedValue({ uri: 'spotify:album:x', name: 'Ørsted', artists: [], coverUrl: null, songs } as never);
    const plays = vi.spyOn(spotify, 'playAlbum');
    await spotify.setShuffle(false);
    const before = spotify.queue().queued.map((q) => q.track.uri);
    openFullScreen();
    await fireEvent.click(screen.getByRole('button', { name: 'Choose another record' }));
    await fireEvent.click(await screen.findByRole('button', { name: 'Play Ørsted after this song' }));
    await waitFor(() => expect(spotify.queue().queued.map((q) => q.track.uri)).toEqual(['spotify:track:a', 'spotify:track:b', ...before]));
    expect(plays).not.toHaveBeenCalled();
    expect(await screen.findByText('Plays next')).toBeTruthy();
  });

  it('sinks away before it goes, and opened again meanwhile it goes at once', async () => {
    const s = setup();
    stop = s.stop;
    let done = () => {};
    const finished = new Promise<void>((r) => (done = r));
    const real = HTMLElement.prototype.getAnimations;
    HTMLElement.prototype.getAnimations = function () {
      // (asked of the whole of it, there is the record too, which never stops)
      if (this.classList.contains('nib-leaving')) return [{ finished: new Promise(() => {}) } as unknown as Animation];
      return this.closest('.nib-leaving') ? [{ finished } as unknown as Animation] : [];
    };
    try {
      openFullScreen();
      await fireEvent.keyDown(window, { key: 'Escape' });
      const host = document.getElementById('nibify-full')!;
      expect(host.classList.contains('nib-leaving')).toBe(true);
      expect(host.inert).toBe(true);
      // (it has begun to sink before the window behind it wakes)
      expect(document.body.classList.contains('nib-full')).toBe(true);
      await waitFor(() => expect(document.body.classList.contains('nib-full')).toBe(false));
      expect(document.getElementById('nibify-full')).toBe(host);
      done();
      await waitFor(() => expect(document.getElementById('nibify-full')).toBeNull());

      openFullScreen();
      await fireEvent.keyDown(window, { key: 'Escape' });
      openFullScreen();
      expect(document.querySelectorAll('#nibify-full')).toHaveLength(1);
      expect(document.getElementById('nibify-full')!.classList.contains('nib-leaving')).toBe(false);
    } finally {
      HTMLElement.prototype.getAnimations = real;
    }
  });

  describe('the words', () => {
    it('lights the line being sung, and a click on a line goes there', async () => {
      const { spotify, stop: s } = setup({ [songs[0]!.uri]: SYNCED });
      stop = s;
      spotify.seek(12_000);
      openFullScreen();
      const lit = await words().findByRole('button', { current: true });
      expect(lit.textContent).toBe('over the hill');
      await fireEvent.click(words().getByRole('button', { name: 'and it stays' }));
      expect(spotify.nowPlaying().positionMs).toBe(30_000);
      await waitFor(() => expect(words().getByRole('button', { current: true }).textContent).toBe('and it stays'));
      expect(words().getByText('Lyrics by Musixmatch')).toBeTruthy();
    });

    it('shows words that are not synced as they are, none lit', async () => {
      stop = setup({ [songs[0]!.uri]: { synced: false, provider: '', lines: [{ ms: 0, text: 'all at once' }] } }).stop;
      openFullScreen();
      expect(await words().findByText('all at once')).toBeTruthy();
      expect(words().queryByRole('button')).toBeNull();
    });

    it('a song without words gets a calm note, and so does one Spotify could not be asked about', async () => {
      const { spotify, stop: s } = setup({ [songs[1]!.uri]: 'fails' });
      stop = s;
      openFullScreen();
      expect(await words().findByText('No words on this one.')).toBeTruthy();
      spotify.next();
      expect(await words().findByText("The words didn't come through.")).toBeTruthy();
    });

    it('without them, the songs of the record are there instead, the playing one marked, each plays when pressed', async () => {
      const { spotify, stop: s } = setup({});
      stop = s;
      openFullScreen();
      const list = within(await words().findByRole('list', { name: 'On this record' }));
      expect(list.getByRole('button', { current: true }).textContent).toContain(songs[0]!.name);
      await fireEvent.click(list.getByRole('button', { name: new RegExp(songs[1]!.name) }));
      await waitFor(() => expect(spotify.nowPlaying().track?.uri).toBe(songs[1]!.uri));
      await waitFor(() => expect(list.getByRole('button', { current: true }).textContent).toContain(songs[1]!.name));
    });

    it('arrive however long Spotify takes to answer (the player reads Spotify again meanwhile)', async () => {
      const { spotify, stop: s } = setup({ [songs[0]!.uri]: SYNCED });
      stop = s;
      const quick = spotify.lyrics.bind(spotify);
      spotify.lyrics = (t) => new Promise((r) => setTimeout(() => r(quick(t)), 120));
      const albumNow = spotify.album.bind(spotify);
      spotify.album = (u) => new Promise((r) => setTimeout(() => r(albumNow(u)), 120));
      // (as the real adapter does: a new song object every time it's read)
      const read = spotify.nowPlaying.bind(spotify);
      spotify.nowPlaying = () => {
        const now = read();
        return { ...now, track: now.track && { ...now.track, album: { ...now.track.album } } };
      };
      openFullScreen();
      expect(await words().findByText('Here comes the light', {}, { timeout: 1000 })).toBeTruthy();
      // (and its record is read: the needle is on it)
      await waitFor(() => expect(document.querySelector('.full .arm')?.getAttribute('data-angle')).toBe('12'));
    });

    it('come with the next song', async () => {
      const { spotify, stop: s } = setup({ [songs[0]!.uri]: SYNCED, [songs[1]!.uri]: { synced: true, provider: '', lines: [{ ms: 0, text: 'noon now' }] } });
      stop = s;
      openFullScreen();
      expect(await words().findByText('Here comes the light')).toBeTruthy();
      spotify.next();
      expect(await words().findByText('noon now')).toBeTruthy();
      expect(words().queryByText('Here comes the light')).toBeNull();
    });
  });
});

describe('the record and the player, changed in full screen', () => {
  afterEach(() => localStorage.clear());

  it('Look opens the pressing, label, tonearm and turntable; a pick shows at once and is kept; Esc closes Look first', async () => {
    const s = setup();
    stop = s.stop;
    openFullScreen();
    await fireEvent.click(screen.getByRole('button', { name: 'Look' }));
    const look = screen.getByRole('group', { name: 'The record and the player' });
    await fireEvent.click(within(within(look).getByRole('radiogroup', { name: 'Tonearm' })).getByRole('radio', { name: 'Silver' }));
    await fireEvent.click(within(within(look).getByRole('radiogroup', { name: 'Base' })).getByRole('radio', { name: 'Walnut' }));
    expect(document.querySelector('.full .vy')?.getAttribute('data-arm')).toBe('silver');
    expect(document.querySelector('.full .body')?.getAttribute('data-deck')).toBe('wood');
    expect(loadSettings()).toMatchObject({ arm: 'silver', deck: 'wood' });
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'The record and the player' })).toBeNull();
    expect(dialog()).toBeTruthy();
    setArm('brass');
    setDeck('none');
  });

  it('the sleeve lies where Settings says, and a press on it moves nothing; there is one record, on the platter', async () => {
    const was = settings.sleeveOver;
    setSleeveOver(false);
    const s = setup();
    stop = s.stop;
    openFullScreen();
    await waitFor(() => expect(document.querySelector('.full .slv')).toBeTruthy());
    const sleeve = document.querySelector('.full .slv')!;
    expect(sleeve.closest('button')).toBeNull();
    await fireEvent.click(sleeve);
    expect(sleeve.classList.contains('front')).toBe(false);
    expect(document.querySelectorAll('.full .vinyl')).toHaveLength(1);
    expect(dialog()).toBeTruthy();
    setSleeveOver(true);
    flushSync();
    expect(sleeve.classList.contains('front')).toBe(true);
    setSleeveOver(was);
  });
});

describe('lineAt', () => {
  it('is the last line that has started, a moment early', () => {
    expect(lineAt(SYNCED, 0)).toBe(0);
    expect(lineAt(SYNCED, 9_850)).toBe(1);
    expect(lineAt(SYNCED, 25_000)).toBe(2);
    expect(lineAt(SYNCED, 99_000)).toBe(3);
  });
  it('is none before the first line, and none when the words are not synced', () => {
    expect(lineAt({ ...SYNCED, lines: [{ ms: 5_000, text: 'late' }] }, 0)).toBe(-1);
    expect(lineAt({ ...SYNCED, synced: false }, 12_000)).toBe(-1);
    expect(lineAt(null, 0)).toBe(-1);
  });
});

it("Spotify's views behind it sleep once it covers them, and wake as it closes", async () => {
  document.body.innerHTML = '<div class="Root__main-view"></div>';
  const view = document.querySelector<HTMLElement>('.Root__main-view')!;
  const stop = startFullScreen(createFakeSpotify());
  openFullScreen();
  await vi.waitFor(() => expect(view.classList.contains('nib-asleep')).toBe(true));
  // (its ✕ pointed at: they wake ahead of the press, and sleep on if none comes)
  const close = document.querySelector('[aria-label="Close full screen"]')!;
  await fireEvent.pointerEnter(close);
  expect(view.classList.contains('nib-asleep')).toBe(false);
  await fireEvent.pointerLeave(close);
  expect(view.classList.contains('nib-asleep')).toBe(true);
  await fireEvent.keyDown(document.getElementById('nibify-full')!.querySelector('.full')!, { key: 'Escape' });
  expect(view.classList.contains('nib-asleep')).toBe(false);
  expect(view.style.containIntrinsicSize ?? '').toBe('');
  // (closed before it had risen: they never sleep)
  openFullScreen();
  stop();
  await new Promise((r) => setTimeout(r, 20));
  expect(view.classList.contains('nib-asleep')).toBe(false);
});

describe('the record in your hands (HeldSleeve)', () => {
  const press = async () => fireEvent.click(await screen.findByRole('button', { name: 'Look at the record' }));
  const sleeve = () => screen.queryByRole('group', { name: /, the record$/ });

  it('the sleeve pressed opens it: its songs, each plays; Esc puts it back and full screen stays', async () => {
    const s = setup();
    stop = s.stop;
    openFullScreen();
    await press();
    const back = within(sleeve()!);
    expect((await back.findByRole('button', { name: 'Pause Morning' })).getAttribute('aria-current')).toBe('true');
    await fireEvent.click(back.getByRole('button', { name: 'Play Dusk' }));
    await waitFor(() => expect(back.getByRole('button', { name: 'Pause Dusk' })).toBeTruthy());
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(sleeve()).toBeNull());
    expect(dialog()).toBeTruthy();
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(dialog()).toBeNull());
  });

  it('one press selects a song, up and down go on from it, the volume left alone, and two play', async () => {
    const s = setup();
    stop = s.stop;
    const loud = vi.spyOn(s.spotify, 'setVolume');
    openFullScreen();
    await press();
    const back = within(sleeve()!);
    const dusk = await back.findByRole('button', { name: 'Play Dusk' });
    await fireEvent.click(dusk, { detail: 1 });
    expect(document.activeElement).toBe(dusk);
    await fireEvent.keyDown(dusk, { key: 'ArrowUp' });
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/Morning|Noon/);
    expect(loud).not.toHaveBeenCalled();
    expect(back.queryByRole('button', { name: 'Pause Dusk' })).toBeNull();
    await fireEvent.click(dusk, { detail: 2 });
    await waitFor(() => expect(back.getByRole('button', { name: 'Pause Dusk' })).toBeTruthy());
  });

  it('a press on the front puts it back too', async () => {
    const s = setup();
    stop = s.stop;
    openFullScreen();
    await press();
    await fireEvent.click(within(sleeve()!).getByRole('button', { name: 'Put the record back' }));
    await waitFor(() => expect(sleeve()).toBeNull());
  });
});

it('a record of two discs, in its order: every song by its number, none with a cover, the second disc named', async () => {
  const s = setup({ [songs[0]!.uri]: null });
  stop = s.stop;
  const album = await s.spotify.album('spotify:album:sun');
  s.spotify.album = async () => ({ ...album, songs: album.songs.map((x, i) => ({ ...x, disc: i < 2 ? 1 : 2, n: i < 2 ? i + 1 : 1 })) });
  openFullScreen();
  await fireEvent.click(await screen.findByRole('button', { name: 'Queue' }));
  const list = await screen.findByRole('list', { name: 'On this record' });
  expect([...list.querySelectorAll('.no')].map((x) => x.textContent)).toEqual(['1', '2', '1']);
  expect([...list.querySelectorAll('.disc')].map((x) => x.textContent)).toEqual(['Disc 1', 'Disc 2']);
  expect(list.querySelector('img')).toBeNull();
});

it('in full screen’s queue a song plays on one press, and Up next is the name alone when it is from the same record', async () => {
  const s = setup({ [songs[0]!.uri]: null });
  stop = s.stop;
  openFullScreen();
  expect(document.querySelector('.full .next')!.textContent).toMatch(/^\s*Up nextNoon$/);
  expect(document.querySelector('.full .next img, .full .next .pic')).toBeNull();
  const away = () => document.querySelector('.full .next')!.classList.contains('away');
  // (no words for this one: the queue is there in their place, and has the next one in it)
  await waitFor(() => expect(away()).toBe(true));
  await fireEvent.click(await screen.findByRole('button', { name: 'Lyrics' }));
  await waitFor(() => expect(away()).toBe(false));
  await fireEvent.click(await screen.findByRole('button', { name: 'Queue' }));
  await fireEvent.click(await screen.findByTitle('Play Dusk'));
  await waitFor(() => expect(s.spotify.nowPlaying().track?.name).toBe('Dusk'));
});

describe('a record brought over to the deck', () => {
  it('is waited for: what lies there stays till the next one is ready', async () => {
    const [a, b] = ['a', 'b'].map((id) => ({ ...fakeTrack(id, `spotify:album:${id}`, 100_000), coverUrl: `https://x/${id}.jpg` }));
    const props = { track: a!, paused: false, record: 'a 1', ready: true };
    const { container, rerender } = render(Deck, props);
    const shown = () => container.querySelector('.slv .jacket img')?.getAttribute('src');
    expect(shown()).toBe(a!.coverUrl);
    await rerender({ track: b!, record: 'b 1', ready: false });
    await new Promise((r) => setTimeout(r, 60));
    expect(shown()).toBe(a!.coverUrl);
    await rerender({ ready: true });
    await waitFor(() => expect(shown()).toBe(b!.coverUrl));
  });
});

it('Tab goes round inside it, not on to Spotify’s panel behind; Look opened from the keyboard has it, and gives it back', async () => {
  const behind = document.createElement('button');
  stop = setup({ Morning: SYNCED }).stop;
  openFullScreen();
  document.body.append(behind);
  const box = dialog()!;
  const stops = () => [...box.querySelectorAll<HTMLElement>('button, input, a[href]')].filter((e) => e.tabIndex >= 0 && !e.closest('[inert]'));
  stops().at(-1)!.focus();
  await fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
  expect(document.activeElement).toBe(stops()[0]);
  const look = screen.getByRole('button', { name: 'Look' });
  look.focus();
  await fireEvent.click(look);
  expect(document.activeElement).toBe(box.querySelector('.lookpanel'));
  // (the words lie under it)
  expect(box.querySelector<HTMLElement>('.side')!.inert).toBe(true);
  await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() => expect(document.activeElement).toBe(look));
});
