// Intentional / Free and the lock (#7), held against the fake Spotify: the switch and the chip in the sidebar, an
// album locked, the music coming back to it, next and previous kept inside it, the record's end, a phone let be, and
// Free never in the way.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { loadSettings, setStartMode } from '../src/lib/settings.svelte';
import { isLocked, lockNow, locks, setMode, startLocks } from '../src/lib/lock.svelte';
import Sidebar from '../src/parts/Sidebar.svelte';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

const record = [fakeTrack('One', 'spotify:album:sun', 100_000), fakeTrack('Two', 'spotify:album:sun', 100_000), fakeTrack('Three', 'spotify:album:sun', 100_000)];
const stray = [fakeTrack('Elsewhere', 'spotify:album:moon')];

let stop = () => {};
let spotify: FakeSpotify;
function playing(from = 0) {
  localStorage.clear();
  spotify = createFakeSpotify();
  spotify.play(record, 'spotify:album:sun', from);
  stop = startLocks(spotify, { tickMs: 10 });
  return spotify;
}
const song = () => spotify.nowPlaying().track?.name;
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

describe('Intentional / Free', () => {
  it('opens as Tune the room says, Free until chosen, and the choice is remembered', async () => {
    localStorage.clear();
    setStartMode('free');
    expect(loadSettings().startMode).toBe('free');
    render(SettingsButton, { spotify: createFakeSpotify() });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.click(within(screen.getByRole('group', { name: 'Listening starts' })).getByRole('button', { name: 'Intentional' }));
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

describe('the start question', () => {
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
    expect(spotify.playFromSpotify([record[2]!], 'spotify:artist:fakes')).toBe(false);
    await waitFor(() => expect(song()).toBe('Three'));
    expect(spotify.nowPlaying().contextUri).toBe('spotify:album:sun');
  });

  it('comes back when something else starts on this computer, at the song and place it left', async () => {
    playing(1);
    setMode('intentional');
    expect(await lockNow('album')).toBe(true);
    spotify.seek(40_000);
    await new Promise((r) => setTimeout(r, 30));
    spotify.play(stray, 'spotify:album:moon');
    await waitFor(() => expect(song()).toBe('Two'));
    await waitFor(() => expect(spotify.nowPlaying().positionMs).toBe(40_000));
    expect(spotify.nowPlaying().contextUri).toBe('spotify:album:sun');
  });

  it('keeps next and previous inside it, and next on the last song ends the record and the lock', async () => {
    playing(2);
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
    setMode('intentional');
    await lockNow('album');
    spotify.seek(98_000);
    await new Promise((r) => setTimeout(r, 30));
    spotify.play(stray, 'spotify:album:moon');
    await waitFor(() => expect(isLocked()).toBe(false));
    expect(song()).toBe('Elsewhere');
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

  it('holds again after a restart', async () => {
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
