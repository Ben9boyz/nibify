// An artist's discography inside nibify's drop-down and sleeve (src/parts/RecordStack.svelte): it lies over the record,
// so the browsing behind never goes, and back is where you were. And what can be dragged out of them.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { setAlbumOpens } from '../src/lib/settings.svelte';
import { startDrags } from '../src/twod/drag';
import { startDrops } from '../src/twod/drop';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const band = { name: 'Sea Band', uri: 'spotify:artist:sea' };
const album = (id: string, name: string) => {
  const uri = `spotify:album:${id}`;
  return { uri, name, artists: [band], coverUrl: `cover:${id}`, songs: [{ ...fakeTrack(`${name} one`, uri), artists: [band], n: 1, disc: 1 }] };
};
const X = album('x', 'Harbour');
const Y = album('y', 'Pier');
const release = (a: typeof X, kind: 'album' | 'single') => ({ uri: a.uri, name: a.name, coverUrl: a.coverUrl, kind, date: '2021-05-07', songs: 1 });
const spotifyWith = () => createFakeSpotify({ start: '/accueil', albums: [X, Y], discographies: [{ ...band, imageUrl: null, releases: [release(X, 'album'), release(Y, 'single')] }] });

const data = () => {
  const held = new Map<string, string>();
  return { held, dt: { setData: (t: string, v: string) => void held.set(t, v), getData: (t: string) => held.get(t) ?? '', setDragImage: vi.fn() } };
};
function drag(el: Element) {
  const { held, dt } = data();
  const e = Object.assign(new Event('dragstart', { bubbles: true, cancelable: true }), { dataTransfer: dt, clientX: 0, clientY: 0 });
  el.dispatchEvent(e);
  return held;
}

describe.each(['drop', 'sleeve'] as const)('in the %s', (opens) => {
  let stop = () => {};
  let spotify: ReturnType<typeof spotifyWith>;
  const box = () => document.querySelector(opens === 'drop' ? '.nib-drop' : '.nib-pull');
  const sheets = () => document.querySelectorAll('.sheet').length;
  beforeEach(async () => {
    setAlbumOpens(opens);
    document.body.innerHTML = `<div class="Root__main-view"><div class="acc-grid"><div class="acc-card" data-uri="${X.uri}" tabindex="0" title="Harbour"><div class="acc-cover"></div><div class="acc-name">Harbour</div></div></div></div>`;
    spotify = spotifyWith();
    const drops = startDrops(spotify);
    const drags = startDrags(spotify);
    stop = () => (drops(), drags());
    await fireEvent.click(document.querySelector('.acc-card')!);
    await screen.findByText('Harbour one');
  });
  afterEach(() => {
    stop();
    setAlbumOpens('drop');
  });

  it("flips through an artist's records, one opened from their discography, and back is at the one you ended on", async () => {
    await fireEvent.click(document.querySelector('.x')!);
    stop();
    const Z = album('z', 'Lagoon');
    spotify = createFakeSpotify({ start: '/accueil', albums: [X, Y, Z], discographies: [{ ...band, imageUrl: null, releases: [release(Z, 'album'), release(Y, 'single')] }] });
    stop = startDrops(spotify);
    document.querySelectorAll('.nib-pull, .nib-pull-dim').forEach((el) => el.remove());
    await fireEvent.click(document.querySelector('.acc-card')!);
    await fireEvent.click(await screen.findByRole('link', { name: 'Sea Band' }));
    const cover = (a: typeof X) => document.querySelector<HTMLElement>(`.sheet:not(.under) [data-record="${a.uri}"]`)!;
    await screen.findByText('2 releases');
    await fireEvent.click(cover(Z));
    const wait = () => new Promise((r) => setTimeout(r, 420));
    const top = () => [...document.querySelectorAll('.sheet:not(.under) h3')].map((h) => h.textContent).join();
    await wait();
    expect(top()).toBe('Lagoon');
    await fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    await wait();
    expect([top(), sheets()]).toEqual(['Pier', 3]);
    // (the last of them)
    await fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    await wait();
    expect([top(), sheets()]).toEqual(['Pier', 3]);
    await fireEvent.click(document.querySelector('.sheet:last-child [aria-label="Previous album"]')!);
    await wait();
    expect([top(), sheets()]).toEqual(['Lagoon', 3]);
    await fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    // (at once, the old one still on its way under)
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    await wait();
    expect([top(), sheets()]).toEqual(['Sea Band', 2]);
    expect(document.activeElement).toBe(cover(Y));
  });

  it("has the artist's other records under the songs: one opens over it, flips among them, and back is here", async () => {
    await fireEvent.click(document.querySelector('.x')!);
    stop();
    const Z = album('z', 'Lagoon');
    const like = { name: 'Low Tide', uri: 'spotify:artist:low', imageUrl: null };
    spotify = createFakeSpotify({ start: '/accueil', albums: [X, Y, Z], discographies: [{ ...band, imageUrl: null, topAlbums: [Z.uri], related: [like], releases: [release(X, 'album'), release(Y, 'album'), release(Z, 'album'), { ...release(Z, 'album'), uri: 'spotify:album:z2' }] }] });
    stop = startDrops(spotify);
    document.querySelectorAll('.nib-pull, .nib-pull-dim').forEach((el) => el.remove());
    await fireEvent.click(document.querySelector('.acc-card')!);
    await screen.findByRole('button', { name: 'More by Sea Band' });
    await screen.findByRole('button', { name: 'Low Tide' }, { timeout: 2000 });
    const wait = () => new Promise((r) => setTimeout(r, 420));
    const top = () => [...document.querySelectorAll('.sheet:not(.under) h3')].map((h) => h.textContent).join();
    // (most listened to first; not the open one, nor one of them twice)
    expect([...document.querySelectorAll<HTMLElement>('.besides [data-record]')].map((c) => c.dataset.record)).toEqual([Z.uri, Y.uri]);
    await fireEvent.click(document.querySelector(`.besides [data-record="${Z.uri}"]`)!);
    await wait();
    expect([top(), sheets()]).toEqual(['Lagoon', 2]);
    await fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    await wait();
    expect([top(), sheets()]).toEqual(['Pier', 2]);
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    await wait();
    expect([top(), sheets()]).toEqual(['Harbour', 1]);
  });

  it('ticks what is in the library, and a press puts it in or takes it out', async () => {
    const song = X.songs[0]!;
    const tick = await screen.findByRole('button', { name: `${song.name} in Liked Songs` });
    expect(tick.getAttribute('aria-pressed')).toBe('false');
    const whole = screen.getByRole('button', { name: 'Harbour in your library' });
    await fireEvent.click(tick);
    await fireEvent.click(whole);
    expect([tick, whole].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'true']);
    expect(await spotify.inLibrary([song.uri, X.uri])).toEqual([true, true]);
    // (taken out in Spotify itself)
    await spotify.setLiked(song.uri, false);
    await waitFor(() => expect(tick.getAttribute('aria-pressed')).toBe('false'));
    expect(whole.getAttribute('aria-pressed')).toBe('true');
  });

  it("an artist's name opens their discography in it: no page opens, the record waits under it, and back is there", async () => {
    const song = screen.getByText('Harbour one');
    const name = screen.getByRole('link', { name: 'Sea Band' });
    name.focus();
    await fireEvent.click(name);
    expect(await screen.findByText('2 releases')).toBeTruthy();
    expect(spotify.pages()).toEqual(['/accueil']);
    expect(box()).not.toBeNull();
    expect(song.closest('.sheet.under')).not.toBeNull(); // (skipped by the browser, and by Tab: lib/focus.ts)
    const covered = song.closest('.sheet')!;
    for (let i = 0; i < 12; i++) {
      await fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab', shiftKey: i % 2 === 0 });
      expect(covered.contains(document.activeElement)).toBe(false);
    }
    await fireEvent.click(screen.getByRole('button', { name: /^Back/ }));
    await waitFor(() => expect(sheets()).toBe(1));
    expect(song.isConnected).toBe(true); // (the very same, not drawn again: its scroll is where it was)
    expect(song.closest('.sheet.under')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(name));
  });

  it("a song's album in a playlist opens over it, with Back to the playlist and nothing beside it", async () => {
    await fireEvent.click(document.querySelector('.x')!);
    stop();
    document.querySelectorAll('.nib-pull, .nib-pull-dim').forEach((el) => el.remove());
    const list = 'spotify:playlist:mine';
    spotify = createFakeSpotify({ start: '/accueil', albums: [X, Y], playlists: [{ uri: list, name: 'Rainy', songs: Y.songs.map((s) => ({ ...s, album: { name: 'Pier', uri: Y.uri } })) }] });
    setAlbumOpens(opens, 'playlists');
    stop = startDrops(spotify);
    const card = document.querySelector<HTMLElement>('.acc-card')!;
    card.dataset.uri = list;
    card.title = 'Rainy';
    card.querySelector('.acc-name')!.textContent = 'Rainy';
    await fireEvent.click(card);
    await fireEvent.click(await screen.findByRole('link', { name: 'Pier' }));
    await waitFor(() => expect(document.querySelector('.sheet:not(.under) h3')?.textContent).toBe('Pier'));
    expect(spotify.pages()).toEqual(['/accueil']);
    expect(document.querySelector('.sheet:last-child .flip')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Back to Rainy' }));
    await waitFor(() => expect(sheets()).toBe(1));
  });

  it('shows their popular songs, which play from them, their top albums, and the banner', async () => {
    const song = Y.songs[0]!;
    const top = { uri: song.uri, name: song.name, artists: [band], albumUri: Y.uri, coverUrl: null, durationMs: 90_000, plays: 1_234_567 };
    vi.spyOn(spotify, 'discography').mockResolvedValue({ ...band, imageUrl: null, releases: [release(X, 'album'), release(Y, 'single')], monthlyListeners: 42_000, bannerUrl: 'https://x/banner', popular: [top], topAlbums: [X.uri, 'spotify:album:gone'] });
    const plays = vi.spyOn(spotify, 'playArtist').mockResolvedValue();
    await fireEvent.click(screen.getByRole('link', { name: 'Sea Band' }));
    expect(await screen.findByText('42,000 monthly listeners · 2 releases')).toBeTruthy();
    expect(document.querySelector('.banner')?.getAttribute('src')).toBe('https://x/banner');
    expect(screen.getByText('1,234,567')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Top albums' }).querySelectorAll('[data-record]').length).toBe(1);
    await fireEvent.click(screen.getByTitle('Play Pier one'));
    expect(plays).toHaveBeenCalledWith(band.uri, expect.objectContaining({ uri: song.uri, albumUri: Y.uri }));
  });

  it('a record opens from it, and Esc goes back one at a time, then closes', async () => {
    await fireEvent.click(screen.getByRole('link', { name: 'Sea Band' }));
    await fireEvent.click(await screen.findByTitle('Pier'));
    await screen.findByText('Pier one');
    expect(sheets()).toBe(3);
    await fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(sheets()).toBe(2));
    await fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(sheets()).toBe(1));
    expect(box()).not.toBeNull();
    await fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(box()).toBeNull());
  });

  it("Spotify's own Back and Forward go through it: sheet by sheet, then away, and all of it again", async () => {
    document.body.insertAdjacentHTML('beforeend', '<div id="global-nav-bar"><div class="main-globalNav-historyButtonsWrapper"><button disabled></button><button disabled></button></div></div>');
    const [back, forward] = document.querySelectorAll<HTMLButtonElement>('#global-nav-bar button') as unknown as [HTMLButtonElement, HTMLButtonElement];
    await fireEvent.click(screen.getByRole('link', { name: 'Sea Band' }));
    await fireEvent.click(await screen.findByTitle('Pier'));
    await screen.findByText('Pier one');
    // (Spotify has no page either way, so both were off: Back is lit, there's nothing to go forward to yet)
    expect([back.disabled, forward.disabled]).toEqual([false, true]);
    await fireEvent.click(back);
    await waitFor(() => expect(sheets()).toBe(2));
    expect(forward.disabled).toBe(false);
    await fireEvent.click(back);
    await waitFor(() => expect(sheets()).toBe(1));
    await fireEvent.click(back);
    await waitFor(() => expect(box()).toBeNull());
    expect([back.disabled, forward.disabled]).toEqual([true, false]);
    for (const n of [1, 2, 3]) {
      await fireEvent.click(forward);
      await waitFor(() => expect(sheets()).toBe(n));
    }
    await waitFor(() => expect(document.querySelector('.sheet:last-child h3')?.textContent).toBe('Pier'));
    expect(forward.disabled).toBe(true);
    // (its keys and the mouse's come by its history, which asks: once for a press)
    await fireEvent.keyDown(document.body, { key: 'F13' });
    spotify.spotifySteps(-1);
    spotify.spotifySteps(-1);
    await waitFor(() => expect(sheets()).toBe(2));
    expect(spotify.pages()).toEqual(['/accueil']);
  });

  it('comes back from a page with what lay over it, and a page opened since is nothing to go forward from', async () => {
    await fireEvent.click(screen.getByRole('link', { name: 'Sea Band' }));
    await screen.findByTitle('Pier');
    spotify.navigate('/show/s');
    if (opens === 'sleeve') await waitFor(() => expect(box()).toBeNull());
    spotify.back();
    await waitFor(() => expect(sheets()).toBe(2));
    expect(await screen.findByTitle('Pier')).toBeTruthy();
  });

  it("the same artist, pressed on a record from their discography, goes back to it rather than piling up", async () => {
    await fireEvent.click(screen.getByRole('link', { name: 'Sea Band' }));
    await fireEvent.click(await screen.findByTitle('Pier'));
    const song = await screen.findByText('Pier one');
    await fireEvent.click(song.closest('.sheet')!.querySelector('.by a')!);
    await waitFor(() => expect(sheets()).toBe(2));
  });

  it('shows one kind of record at a time', async () => {
    await fireEvent.click(screen.getByRole('link', { name: 'Sea Band' }));
    await fireEvent.click(await screen.findByRole('button', { name: /^Singles/ }));
    expect(screen.queryByTitle('Pier')).not.toBeNull();
    expect(document.querySelectorAll('.covers li').length).toBe(1);
  });

  it('a song can be dragged out as Spotify drags one, and so can the record', () => {
    expect(drag(screen.getByText('Harbour one').closest('.song')!).get('text/x-spotify-tracks')).toMatch(/^spotify:track:/);
    expect(drag(document.querySelector('.slv')!).get('text/uri-list')).toBe('https://open.spotify.com/album/x');
  });

  if (opens === 'sleeve')
    it('the sleeve steps aside while something is dragged out of it, and comes back', async () => {
      drag(screen.getByText('Harbour one').closest('.song')!);
      expect(box()!.classList.contains('aside')).toBe(false); // (not at once: the browser would give the drag up)
      await waitFor(() => expect(box()!.classList.contains('aside')).toBe(true));
      window.dispatchEvent(new Event('dragend'));
      expect(box()!.classList.contains('aside')).toBe(false);
    });
});

it("a cover of the 2D view can be picked up, by itself, not by a button on it", async () => {
  document.body.innerHTML = `<div class="acc-tile" data-uri="spotify:playlist:p" title="Mood"><button>play</button></div>`;
  const stop = startDrags(spotifyWith());
  const card = document.querySelector<HTMLElement>('.acc-tile')!;
  card.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 })));
  expect(card.draggable).toBe(true);
  expect(drag(card).get('text/uri-list')).toBe('https://open.spotify.com/playlist/p');
  stop();
});

it("the rows of Stats and of your tops are dragged as covers are, as what they are", async () => {
  document.body.innerHTML =
    '<div class="acc-srow" data-drags="spotify:track:one"><img alt="" draggable="false"><div class="acc-srow-title">Harbour one</div></div><div class="acc-srow"><b>no address</b></div>';
  const stop = startDrags(spotifyWith());
  const [song, none] = [...document.querySelectorAll<HTMLElement>('.acc-srow')];
  await fireEvent.pointerDown(song!.querySelector('img')!, { button: 0 });
  await fireEvent.pointerDown(none!, { button: 0 });
  expect(song!.draggable).toBe(true);
  expect(none!.draggable).toBeFalsy();
  expect([...drag(song!).values()].join(' ')).toContain('one');
  stop();
});
