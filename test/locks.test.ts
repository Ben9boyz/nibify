// Intentional / Free and the lock (#7), held against the fake Spotify: the switch and the chip in the sidebar, an
// album locked, the music coming back to it, next and previous kept inside it, the record's end, a phone let be, and
// Free never in the way.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { loadSettings, setLockAsk, setLockPlaylists, setStartMode } from '../src/lib/settings.svelte';
import { startSheet } from '../src/lib/lock.svelte';
import { isLocked, lockNow, lockedStep, locks, setMode, startLocks, wantsShuffle } from '../src/lib/lock.svelte';
import Sidebar from '../src/parts/Sidebar.svelte';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

const record = [fakeTrack('One', 'spotify:album:sun', 100_000), fakeTrack('Two', 'spotify:album:sun', 100_000), fakeTrack('Three', 'spotify:album:sun', 100_000)];
const stray = [fakeTrack('Elsewhere', 'spotify:album:moon')];

let stop = () => {};
let spotify: FakeSpotify;
const moon = [fakeTrack('Moon one', 'spotify:album:moon'), fakeTrack('Moon two', 'spotify:album:moon')];
function playing(from = 0) {
  localStorage.clear();
  sessionStorage.clear();
  spotify = createFakeSpotify({ catalog: moon });
  spotify.play(record, 'spotify:album:sun', from);
  stop = startLocks(spotify, { tickMs: 10 });
  return spotify;
}
const song = () => spotify.nowPlaying().track?.name;
/** the next lock lets you skip inside the album (the pop-up's choice, remembered) */
const skipsAllowed = () => localStorage.setItem('nibify:start-choice', JSON.stringify({ order: 'inorder', lock: 'album', mins: 30, skip: true }));
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

describe('Intentional / Free', () => {
  it('opens as Tune the room says, Free until chosen, and the choice is remembered', async () => {
    localStorage.clear();
  sessionStorage.clear();
    setStartMode('free');
    expect(loadSettings().startMode).toBe('free');
    render(SettingsButton, { spotify: createFakeSpotify() });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.click(screen.getByRole('tab', { name: 'Player' }));
    await fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Spotify opens in' })).getByRole('radio', { name: 'Intentional' }));
    expect(loadSettings().startMode).toBe('intentional');
    stop = startLocks(createFakeSpotify());
    expect(locks.mode).toBe('intentional');
    stop();
    setStartMode('free');
  });

  it('in the sidebar: the switch, and the chip that locks the album playing (never offering "No lock")', async () => {
    playing();
    render(Sidebar, { spotify, tickMs: 10 });
    expect(screen.queryByRole('button', { name: /No lock/ })).toBeNull();
    await fireEvent.click(within(screen.getByRole('group', { name: 'Listening' })).getByRole('button', { name: 'Intentional' }));
    await fireEvent.click(screen.getByRole('button', { name: /No lock/ }));
    const menu = screen.getByRole('menu');
    expect(within(menu).queryByText('No lock')).toBeNull();
    await fireEvent.click(within(menu).getByText('The whole record'));
    await waitFor(() => expect(screen.getByRole('button', { name: /Locked to the end/ })).toBeTruthy());
    // Free is refused while it holds
    await fireEvent.click(within(screen.getByRole('group', { name: 'Listening' })).getByRole('button', { name: 'Free' }));
    expect(locks.mode).toBe('intentional');
    expect(screen.getByText(/No skipping until the record ends/)).toBeTruthy();
  });
});

describe('the lock report', () => {
  it('Option-click on Intentional copies what the lock sees, without switching', async () => {
    playing();
    render(Sidebar, { spotify, tickMs: 10 });
    await fireEvent.click(within(screen.getByRole('group', { name: 'Listening' })).getByRole('button', { name: 'Intentional' }), { altKey: true });
    await waitFor(() => expect(spotify.copied).toHaveLength(1));
    expect(JSON.parse(spotify.copied[0]!)).toMatchObject({ nibify: 'lock report', started: true, mode: 'free', playingHere: true, fromAlbum: true });
    expect(locks.mode).toBe('free');
  });
});

describe('the start question in the sidebar (Lock is asked: after it starts)', () => {
  beforeEach(() => setLockAsk('after'));
  afterEach(() => setLockAsk('popup'));
  it('asks to lock the album as Intentional is turned on, and when another album starts; Not now lets it be', async () => {
    playing();
    render(Sidebar, { spotify, tickMs: 10 });
    expect(screen.queryByRole('group', { name: /^Lock / })).toBeNull();
    await fireEvent.click(within(screen.getByRole('group', { name: 'Listening' })).getByRole('button', { name: 'Intentional' }));
    const q = await screen.findByRole('group', { name: 'Lock Fake Album?' });
    await fireEvent.click(within(q).getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('group', { name: /^Lock / })).toBeNull();
    // the same album isn't asked about again; another one is
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole('group', { name: /^Lock / })).toBeNull();
    spotify.play(stray, 'spotify:album:moon');
    const again = await screen.findByRole('group', { name: 'Lock Fake Album?' });
    await fireEvent.click(within(again).getByRole('button', { name: 'Whole album' }));
    await waitFor(() => expect(isLocked()).toBe(true));
    expect(locks.lock?.uri).toBe('spotify:album:moon');
    expect(screen.queryByRole('group', { name: /^Lock / })).toBeNull();
  });

  it("isn't asked in Free, nor for a playlist", async () => {
    playing();
    await new Promise((r) => setTimeout(r, 30));
    expect(locks.ask).toBeNull();
    setMode('intentional');
    spotify.play(stray, 'spotify:playlist:mix');
    await new Promise((r) => setTimeout(r, 30));
    expect(locks.ask).toBeNull();
  });
});

describe('the start question as a pop-up (Lock is asked: as you press play, the default)', () => {
  let off = () => {};
  afterEach(() => off());

  it('asks before an album plays: Start plays it as chosen, locked, and remembers the choice', async () => {
    playing();
    off = startSheet();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null; // (the album already playing was asked about as it was found)
    // (Spotify's own play button on the moon album: the whole album)
    expect(spotify.playFromSpotify(moon, 'spotify:album:moon')).toBe(false);
    expect(song()).toBe('One');
    const sheet = await screen.findByRole('dialog', { name: 'Start Fake Album' });
    expect(within(sheet).getByText('First time: these are the defaults')).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: /Whole album/ }).getAttribute('aria-pressed')).toBe('true');
    await fireEvent.click(within(sheet).getByRole('button', { name: /Shuffle/ }));
    await fireEvent.click(within(sheet).getByRole('button', { name: /Start/ }));
    await waitFor(() => expect(isLocked()).toBe(true));
    expect(locks.lock?.uri).toBe('spotify:album:moon');
    expect(spotify.nowPlaying().contextUri).toBe('spotify:album:moon');
    expect(spotify.nowPlaying().shuffle).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(JSON.parse(localStorage.getItem('nibify:start-choice')!)).toMatchObject({ order: 'shuffle', lock: 'album' });
  });

  it('a song pressed, in the middle of an album, plays at once, and the lock is asked about over it; once for that album', async () => {
    playing();
    off = startSheet();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null;
    expect(spotify.playFromSpotify(moon, 'spotify:album:moon', 1)).toBe(true);
    expect(song()).toBe('Moon two');
    expect(await screen.findByRole('dialog', { name: 'Lock Fake Album' })).toBeTruthy();
    expect(song()).toBe('Moon two');
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(spotify.playFromSpotify(moon, 'spotify:album:moon', 0)).toBe(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('an album found standing still is asked about once it plays; never in Free', async () => {
    playing();
    off = startSheet();
    setMode('free');
    spotify.playFromSpotify(moon, 'spotify:album:moon', 1);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
    spotify.togglePlay();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
    spotify.togglePlay();
    expect(await screen.findByRole('dialog', { name: 'Lock Fake Album' }, { timeout: 2500 })).toBeTruthy();
  });

  it('Not now (or Esc) plays nothing; No lock plays it free', async () => {
    playing();
    off = startSheet();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null;
    spotify.playFromSpotify(moon, 'spotify:album:moon');
    await screen.findByRole('dialog');
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(song()).toBe('One');
    spotify.playFromSpotify(moon, 'spotify:album:moon');
    const sheet = await screen.findByRole('dialog');
    await fireEvent.click(within(sheet).getByRole('button', { name: /No lock/ }));
    await fireEvent.click(within(sheet).getByRole('button', { name: /Start/ }));
    await waitFor(() => expect(song()).toBe('Moon one'));
    expect(isLocked()).toBe(false);
  });

  it('Shuffle pressed for a record: the pop-up starts at Shuffle, whatever was picked last', async () => {
    playing();
    off = startSheet();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null;
    wantsShuffle('spotify:album:moon');
    await spotify.playAlbum('spotify:album:moon');
    const sheet = await screen.findByRole('dialog', { name: 'Start Fake Album' });
    expect(within(sheet).getByRole('button', { name: /Shuffle/ }).getAttribute('aria-pressed')).toBe('true');
    await fireEvent.click(within(sheet).getByRole('button', { name: /Start/ }));
    await waitFor(() => expect(spotify.nowPlaying()).toMatchObject({ shuffle: true, contextUri: 'spotify:album:moon' }));
  });

  it('Intentional is turned off in the pop-up itself: Start just plays, and nothing asks after', async () => {
    playing();
    off = startSheet();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null;
    spotify.playFromSpotify(moon, 'spotify:album:moon');
    const sheet = await screen.findByRole('dialog', { name: 'Start Fake Album' });
    const mode = within(sheet).getByRole('switch', { name: /Intentional listening/ });
    expect(mode.getAttribute('aria-checked')).toBe('true');
    await fireEvent.click(mode);
    expect(locks.mode).toBe('free');
    expect(screen.getByRole('dialog')).toBe(sheet);
    await fireEvent.click(within(sheet).getByRole('button', { name: /Start/ }));
    await waitFor(() => expect(song()).toBe('Moon one'));
    await new Promise((r) => setTimeout(r, 50));
    expect(isLocked()).toBe(false);
    expect(locks.mode).toBe('free');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(spotify.playFromSpotify(moon, 'spotify:album:moon')).toBe(true);
  });

  it('asks once: no lock question after the record is locked from the pop-up, even when Spotify was slow to change over', async () => {
    playing();
    off = startSheet();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null;
    spotify.playFromSpotify(moon, 'spotify:album:moon');
    const sheet = await screen.findByRole('dialog', { name: 'Start Fake Album' });
    // (Spotify slow to give the album: the lock half is asked while the start is still on its way)
    const album = spotify.album.bind(spotify);
    spotify.album = (uri) => new Promise((res) => setTimeout(() => res(album(uri)), 60));
    try {
      await fireEvent.click(within(sheet).getByRole('button', { name: /Start/ }));
      await waitFor(() => expect(isLocked()).toBe(true));
    } finally {
      spotify.album = album;
    }
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('when an album started without asking, asks the lock half alone, with no "No lock"', async () => {
    playing();
    off = startSheet();
    setMode('intentional');
    const sheet = await screen.findByRole('dialog', { name: 'Lock Fake Album' });
    expect(within(sheet).queryByRole('button', { name: /No lock/ })).toBeNull();
    await fireEvent.click(within(sheet).getByRole('button', { name: /Lock it/ }));
    await waitFor(() => expect(isLocked()).toBe(true));
    expect(song()).toBe('One');
  });
});

describe('a locked album', () => {
  it('stops a play of something else on this computer before it starts, and says why', async () => {
    playing(1);
    setMode('intentional');
    await lockNow('album');
    expect(spotify.playFromSpotify(stray, 'spotify:artist:moon')).toBe(false);
    expect(song()).toBe('Two');
    expect(locks.said).toMatch(/No skipping until the record ends/);
  });

  it("plays a song of the record started from elsewhere (its artist's page) from the record itself", async () => {
    playing(0);
    setMode('intentional');
    await lockNow('album');
    expect(spotify.playFromSpotify([record[2]!], 'spotify:artist:fakes', 0)).toBe(false);
    await waitFor(() => expect(song()).toBe('Three'));
    expect(spotify.nowPlaying().contextUri).toBe('spotify:album:sun');
  });

  it('comes back when something else starts on this computer, at the song and place it left', async () => {
    playing(1);
    skipsAllowed();
    setMode('intentional');
    expect(await lockNow('album')).toBe(true);
    spotify.seek(40_000);
    await new Promise((r) => setTimeout(r, 30));
    spotify.play(stray, 'spotify:album:moon');
    await waitFor(() => expect(song()).toBe('Two'));
    await waitFor(() => expect(spotify.nowPlaying().positionMs).toBe(40_000));
    expect(spotify.nowPlaying().contextUri).toBe('spotify:album:sun');
  });

  it("lets the song's music video play (Spotify's Switch to video), and holds to it as that song", async () => {
    playing(1);
    setMode('intentional');
    expect(await lockNow('album')).toBe(true);
    spotify.seek(20_000);
    await new Promise((r) => setTimeout(r, 30));
    const video = { ...fakeTrack('Two (Official Video)', 'spotify:album:videos', 106_000), uri: 'spotify:track:two-video', isVideo: true };
    spotify.play([video], 'spotify:album:sun');
    spotify.seek(20_500);
    await new Promise((r) => setTimeout(r, 80));
    expect(spotify.nowPlaying().track?.uri).toBe('spotify:track:two-video');
    expect(isLocked()).toBe(true);
    // (something else is still refused)
    spotify.play(stray, 'spotify:album:moon');
    await waitFor(() => expect(song()).toBe('Two'));
  });

  it('keeps next and previous inside it, and next on the last song ends the record and the lock', async () => {
    playing(2);
    skipsAllowed();
    setMode('intentional');
    await lockNow('album');
    render(Sidebar, { spotify, tickMs: 10 });
    await fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(song()).toBe('Two'));
    await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(song()).toBe('Three'));
    await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(isLocked()).toBe(false);
    expect(song()).toBe('Three');
    expect(spotify.nowPlaying().paused).toBe(true);
  });

  it('ends when its last song is heard to the end, letting what comes after play', async () => {
    playing(2);
    skipsAllowed();
    setMode('intentional');
    await lockNow('album');
    spotify.seek(98_000);
    await new Promise((r) => setTimeout(r, 30));
    spotify.play(stray, 'spotify:album:moon');
    await waitFor(() => expect(isLocked()).toBe(false));
    expect(song()).toBe('Elsewhere');
  });

  // (the owner: the lock stayed on after the album played out. Spotify, at its end, stays on the last song, paused
  // and back at its start; with repeat on, it starts the album again)
  it('ends when the album plays out and Spotify stops on its last song', async () => {
    playing(2);
    setMode('intentional');
    await lockNow('album');
    spotify.playTo(98_000);
    await new Promise((r) => setTimeout(r, 30));
    spotify.songEnds();
    await waitFor(() => expect(isLocked()).toBe(false));
    expect(song()).toBe('Three');
    expect(spotify.nowPlaying().paused).toBe(true);
  });

  it('ends when the album plays out and Spotify, on repeat, starts it again: the album stops there', async () => {
    playing(2);
    setMode('intentional');
    await lockNow('album');
    spotify.setRepeat('context');
    spotify.playTo(98_000);
    await new Promise((r) => setTimeout(r, 30));
    spotify.songEnds();
    await waitFor(() => expect(isLocked()).toBe(false));
    expect(song()).toBe('One');
    expect(spotify.nowPlaying().paused).toBe(true);
  });

  it('ends when its last song is heard to the end and repeat starts the record again (skipping allowed or not)', async () => {
    for (const skip of [false, true]) {
      playing(2);
      if (skip) skipsAllowed();
      setMode('intentional');
      // (near the end of the last song before locking: with skipping not allowed, the lock refuses the seek)
      spotify.seek(98_000);
      await lockNow('album');
      await new Promise((r) => setTimeout(r, 30));
      // (Spotify's repeat: the record again, from its first song)
      spotify.play(record, 'spotify:album:sun', 0);
      await waitFor(() => expect(isLocked()).toBe(false));
      expect(locks.said).toMatch(/The record is over/);
      stop();
    }
  });

  it('ends at the record\'s end with repeat on even when the last look at its last song was long before (window hidden)', async () => {
    for (const skip of [false, true]) {
      playing(2);
      if (skip) skipsAllowed();
      setMode('intentional');
      await lockNow('album');
      await new Promise((r) => setTimeout(r, 30));
      // (Spotify's tick slowed to nothing while hidden: the last song plays out unseen, then repeat starts the record)
      const later = Date.now() + 100_000;
      const clock = vi.spyOn(Date, 'now').mockReturnValue(later);
      try {
        spotify.play(record, 'spotify:album:sun', 0);
        await waitFor(() => expect(isLocked()).toBe(false));
        expect(locks.said).toMatch(/The record is over/);
      } finally {
        clock.mockRestore();
      }
      stop();
    }
  });

  it('still stops a play started here while this computer steers another one', async () => {
    playing(1);
    setMode('intentional');
    await lockNow('album');
    await spotify.transferTo('kitchen');
    expect(spotify.playFromSpotify(stray, 'spotify:artist:moon')).toBe(false);
    expect(song()).toBe('Two');
  });

  it('lets another device (a phone) be', async () => {
    playing();
    setMode('intentional');
    await lockNow('album');
    await spotify.transferTo('kitchen');
    spotify.play(stray, 'spotify:album:moon');
    await new Promise((r) => setTimeout(r, 50));
    expect(song()).toBe('Elsewhere');
    expect(isLocked()).toBe(true);
  });

  it('for a while: lifted when the time is up', async () => {
    playing();
    setMode('intentional');
    await lockNow('time', 15);
    expect(locks.lock?.kind).toBe('time');
    locks.lock = { ...locks.lock!, endsAt: Date.now() - 1 };
    await waitFor(() => expect(locks.lock).toBeNull());
  });

  it('is lifted when Spotify is quit and opened again (a lock an older nibify kept too)', async () => {
    playing();
    setMode('intentional');
    await lockNow('album');
    stop();
    // (quitting clears what's kept while Spotify is open; an older nibify kept it for good)
    const kept = sessionStorage.getItem('nibify:lock')!;
    sessionStorage.clear();
    localStorage.setItem('nibify:lock', kept);
    stop = startLocks(spotify, { tickMs: 10 });
    expect(isLocked()).toBe(false);
    expect(localStorage.getItem('nibify:lock')).toBeNull();
  });

  it('holds again after Spotify reloads its page', async () => {
    playing();
    setMode('intentional');
    await lockNow('album');
    stop();
    stop = startLocks(spotify, { tickMs: 10 });
    expect(isLocked()).toBe(true);
    expect(locks.mode).toBe('intentional');
    await new Promise((r) => setTimeout(r, 30));
    spotify.play(stray, 'spotify:album:moon');
    await waitFor(() => expect(song()).toBe('One'));
  });
});

describe('a lock with skipping not allowed (the default)', () => {
  it('refuses next, previous and seeking, here and in Spotify, saying why; the record plays on', async () => {
    playing(1);
    setMode('intentional');
    await lockNow('album');
    expect(locks.lock?.skip).toBe(false);
    render(Sidebar, { spotify, tickMs: 10 });
    await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    spotify.next();
    spotify.seek(50_000);
    expect(song()).toBe('Two');
    expect(spotify.nowPlaying().positionMs).toBe(0);
    expect(screen.getByText(/No skipping until the record ends/)).toBeTruthy();
    // the record's other songs, pressed (full screen's bar, its page): refused too
    await spotify.playAlbum('spotify:album:sun', record[2]!.uri);
    expect(song()).toBe('Two');
  });

  it('a skip that slipped past goes back to the song and the place it was at', async () => {
    playing(0);
    setMode('intentional');
    await lockNow('album');
    spotify.play(record, 'spotify:album:sun', 0); // (an unguarded way back to the start, then on)
    await new Promise((r) => setTimeout(r, 30));
    spotify.play(record, 'spotify:album:sun', 2);
    await waitFor(() => expect(song()).toBe('One'));
  });
});

describe('Free', () => {
  it("never interferes: there's nothing to lock, and anything plays", async () => {
    playing();
    expect(locks.mode).toBe('free');
    expect(await lockNow('album')).toBe(false);
    expect(spotify.playFromSpotify(stray, 'spotify:artist:moon')).toBe(true);
    spotify.play(stray, 'spotify:album:moon');
    await new Promise((r) => setTimeout(r, 50));
    expect(song()).toBe('Elsewhere');
  });
});

describe('a playlist, when Settings → Player says playlists can be locked', () => {
  const mix = [fakeTrack('Mix one', 'spotify:album:a', 100_000), fakeTrack('Mix two', 'spotify:album:b', 100_000), fakeTrack('Mix three', 'spotify:album:c', 100_000)];
  let off = () => {};
  function playingMix(from = 0) {
    localStorage.clear();
    sessionStorage.clear();
    spotify = createFakeSpotify({ catalog: moon, playlists: [{ uri: 'spotify:playlist:mix', name: 'Night mix', songs: mix }] });
    spotify.play(mix, 'spotify:playlist:mix', from);
    stop = startLocks(spotify, { tickMs: 10 });
  }
  afterEach(() => {
    off();
    setLockPlaylists(false);
    setLockAsk('popup');
  });

  it('is off at first: a playlist plays free, and the chip has nothing to lock', async () => {
    expect(loadSettings().lockPlaylists).toBe(false);
    playingMix(1);
    setMode('intentional');
    expect(await lockNow('album')).toBe(false);
    expect(isLocked()).toBe(false);
  });

  it('is chosen in Settings → Player, and remembered', async () => {
    localStorage.clear();
    setStartMode('intentional');
    render(SettingsButton, { spotify: createFakeSpotify() });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.click(screen.getByRole('tab', { name: 'Player' }));
    await fireEvent.click(within(screen.getByRole('radiogroup', { name: 'What can be locked' })).getByRole('radio', { name: 'Albums and playlists' }));
    expect(loadSettings().lockPlaylists).toBe(true);
    setStartMode('free');
  });

  it('locks to its end as a CD: something else started here comes back to it, at the same song', async () => {
    playingMix(1);
    setLockPlaylists(true);
    skipsAllowed();
    setMode('intentional');
    expect(await lockNow('album')).toBe(true);
    expect(locks.lock).toMatchObject({ uri: 'spotify:playlist:mix', kind: 'CD' });
    expect(spotify.playFromSpotify(stray, 'spotify:artist:moon')).toBe(false);
    spotify.play(stray, 'spotify:album:moon');
    await waitFor(() => expect(song()).toBe('Mix two'));
    expect(spotify.nowPlaying().contextUri).toBe('spotify:playlist:mix');
  });

  it('a record that could not be read just plays: the button never does nothing', async () => {
    playing();
    setMode('intentional');
    setLockAsk('popup');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null; // (the album already playing, asked about)
    vi.spyOn(spotify, 'album').mockRejectedValue(new Error('offline'));
    const plays = vi.spyOn(spotify, 'playAlbum').mockResolvedValue();
    expect(spotify.playFromSpotify(moon, 'spotify:album:moon')).toBe(false);
    await waitFor(() => expect(plays).toHaveBeenCalledWith('spotify:album:moon', undefined));
    expect(locks.sheet).toBeNull();
  });

  it('the pop-up asks before a playlist plays, offering the whole playlist', async () => {
    playing();
    setLockPlaylists(true);
    spotify = createFakeSpotify({ playlists: [{ uri: 'spotify:playlist:mix', name: 'Night mix', songs: mix }] });
    stop();
    spotify.play(record, 'spotify:album:sun');
    stop = startLocks(spotify, { tickMs: 10 });
    off = startSheet();
    setMode('intentional');
    await new Promise((r) => setTimeout(r, 30));
    locks.sheet = null;
    expect(spotify.playFromSpotify(mix, 'spotify:playlist:mix')).toBe(false);
    const sheet = await screen.findByRole('dialog', { name: 'Start Night mix' });
    await fireEvent.click(within(sheet).getByRole('button', { name: /Whole playlist/ }));
    await fireEvent.click(within(sheet).getByRole('button', { name: /Start/ }));
    await waitFor(() => expect(isLocked()).toBe(true));
    expect(locks.lock?.uri).toBe('spotify:playlist:mix');
  });

  it('in the sidebar (Lock is asked: after it starts), asks about the playlist by its name', async () => {
    setLockAsk('after');
    playingMix(0);
    setLockPlaylists(true);
    render(Sidebar, { spotify, tickMs: 10 });
    setMode('intentional');
    const q = await screen.findByRole('group', { name: 'Lock Night mix?' });
    await fireEvent.click(within(q).getByRole('button', { name: 'Whole playlist' }));
    await waitFor(() => expect(locks.lock?.uri).toBe('spotify:playlist:mix'));
  });
});

describe('a locked record on Shuffle', () => {
  const shuffled = async () => {
    playing();
    skipsAllowed();
    await spotify.setShuffle(true);
    spotify.play([record[2]!, record[0]!, record[1]!], 'spotify:album:sun');
    setMode('intentional');
    expect(await lockNow('album')).toBe(true);
    expect(locks.lock!.endsAt - Date.now()).toBeGreaterThan(300_000);
  };
  const ends = async () => {
    spotify.playTo(spotify.nowPlaying().track!.durationMs - 100);
    await new Promise((r) => setTimeout(r, 40));
    spotify.songEnds();
    await new Promise((r) => setTimeout(r, 40));
  };

  it('plays on after the song listed last, and is over once every song has played', async () => {
    await shuffled();
    await ends();
    expect([song(), isLocked(), spotify.nowPlaying().paused]).toEqual(['One', true, false]);
    await ends();
    expect([song(), isLocked()]).toEqual(['Two', true]);
    await ends();
    expect(isLocked()).toBe(false);
  });

  it("next is Spotify's own until every song has had its turn", async () => {
    await shuffled();
    expect(lockedStep('next')).toBe(false);
    spotify.next();
    await new Promise((r) => setTimeout(r, 40));
    expect([song(), isLocked()]).toEqual(['One', true]);
    spotify.next();
    await new Promise((r) => setTimeout(r, 40));
    expect(lockedStep('next')).toBe(true);
    expect(isLocked()).toBe(false);
  });
});
