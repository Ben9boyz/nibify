// Going back leaves things as they were: a record open in the 2D view is open again, an artist's discography asked for
// inside it stays inside it, and Spotify's own pages float only in Spotify's sleeve, else come up softly.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { arriving, startArrivals } from '../src/lib/arrive';
import { setAlbumOpens, setFillView } from '../src/lib/settings.svelte';
import { startSleeve } from '../src/lib/sleeve';
import { ownHome } from '../src/home';
import { startDrops } from '../src/twod/drop';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const band = { name: 'Sea Band', uri: 'spotify:artist:sea' };
const uri = 'spotify:album:x';
const X = { uri, name: 'Harbour', artists: [band], coverUrl: 'c', songs: [{ ...fakeTrack('Harbour one', uri), artists: [band], n: 1, disc: 1 }] };
const grid = () => {
  document.body.innerHTML = `<div class="Root__main-view"><div class="acc-page"><div class="nib-home-kept"><div class="acc-grid"><div class="acc-card" data-uri="${uri}" tabindex="0"><div class="acc-cover"></div><div class="acc-name">Harbour</div></div></div></div></div></div>`;
};
const ask = () => window.dispatchEvent(new CustomEvent('nibify:discography', { cancelable: true, detail: { uri: band.uri } }));
let stop = () => {};
afterEach(() => {
  stop();
  setAlbumOpens('drop');
  setFillView(false);
  document.body.className = '';
});

describe.each([
  ['drop', '.nib-drop'],
  ['sleeve', '.nib-pull'],
] as const)('a record open in the %s', (opens, box) => {
  let spotify: ReturnType<typeof createFakeSpotify>;
  beforeEach(async () => {
    setAlbumOpens(opens);
    grid();
    spotify = createFakeSpotify({ start: '/accueil', albums: [X], discographies: [{ ...band, imageUrl: null, releases: [{ uri, name: 'Harbour', coverUrl: 'c', kind: 'album', date: '2021', songs: 1 }] }] });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    await screen.findByText('Harbour one');
  });

  it('Full discography, right-clicked in it, opens in it: no page', async () => {
    await fireEvent.contextMenu(screen.getByText('Harbour one'));
    expect(ask()).toBe(false);
    expect(await screen.findByText('1 release')).toBeTruthy();
    expect(spotify.pages()).toEqual(['/accueil']);
  });

  it('is open again as you come back from another page, the 2D view drawn anew', async () => {
    spotify.navigate('/artist/sea');
    document.querySelector('.Root__main-view')!.innerHTML = '';
    await waitFor(() => expect(document.querySelector(box)).toBeNull());
    spotify.back();
    expect(document.querySelector(box)).toBeNull();
    const other = document.body.innerHTML;
    grid();
    expect(other).not.toBe(document.body.innerHTML);
    await waitFor(() => expect(document.querySelector(box)).not.toBeNull());
    await screen.findByText('Harbour one');
  });

  it.each(['pointerDown', 'keyDown', 'wheel'] as const)("doesn't open by itself once you've done something else (%s), its cover turning up later", async (act) => {
    spotify.navigate('/artist/sea');
    document.querySelector('.Root__main-view')!.innerHTML = '';
    await waitFor(() => expect(document.querySelector(box)).toBeNull());
    spotify.back();
    await new Promise((r) => setTimeout(r, 100));
    await fireEvent[act](document.body);
    grid();
    await new Promise((r) => setTimeout(r, 200));
    expect(document.querySelector(box)).toBeNull();
  });

  it('is scrolled where you had it, too', async () => {
    document.querySelector(`${box} .songs`)!.scrollTop = 840;
    spotify.navigate('/artist/sea');
    document.querySelector('.Root__main-view')!.innerHTML = '';
    await waitFor(() => expect(document.querySelector(box)).toBeNull());
    spotify.back();
    grid();
    await waitFor(() => expect(document.querySelector(`${box} .songs`)?.scrollTop).toBe(840));
  });

  it('is there again after a song of it was dropped on a playlist in My playlists, the tab changed and back', async () => {
    const tab = (detail: string) => window.dispatchEvent(new CustomEvent('nibify:spring', { detail }));
    document.querySelector(`${box} .songs`)!.scrollTop = 840;
    tab('out');
    document.querySelector('.nib-home-kept')!.innerHTML = '';
    if (opens === 'drop') await waitFor(() => expect(document.querySelector(box)).toBeNull());
    document.querySelector('.nib-home-kept')!.innerHTML = `<div class="acc-grid"><div class="acc-card" data-uri="${uri}" tabindex="0"><div class="acc-cover"></div><div class="acc-name">Harbour</div></div></div>`;
    tab('back');
    await waitFor(() => expect(document.querySelector(`${box} .songs`)?.scrollTop).toBe(840));
    expect(document.querySelectorAll(box)).toHaveLength(1);
  });

  it('Home is home: nothing opens by itself there, nor is anything left open; back still opens it again', async () => {
    const off = ownHome(spotify, () => '2d');
    const still = async () => (await new Promise((r) => setTimeout(r, 150)), document.querySelector(box));
    // (from another page)
    spotify.navigate('/artist/sea');
    spotify.navigate('/');
    expect(spotify.location()).toBe('/accueil');
    await waitFor(() => expect(document.querySelector(box)).toBeNull());
    expect(await still()).toBeNull();
    // (opened there again: a page and back opens it, Home then hasn't lost the place)
    await fireEvent.click(document.querySelector('.acc-card')!);
    await screen.findByText('Harbour one');
    spotify.navigate('/artist/sea');
    grid();
    spotify.back();
    await waitFor(() => expect(document.querySelector(box)).not.toBeNull());
    // (and pressed with one open)
    await screen.findByText('Harbour one');
    spotify.navigate('/');
    await waitFor(() => expect(document.querySelector(box)).toBeNull(), { timeout: 2000 });
    expect(await still()).toBeNull();
    off();
  });

  it('closed by you, stays closed', async () => {
    await fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(document.querySelector(box)).toBeNull());
    spotify.navigate('/artist/sea');
    spotify.back();
    await new Promise((r) => setTimeout(r, 120));
    expect(document.querySelector(box)).toBeNull();
  });
});

it('an artist with no records says so, and one that could not be read can be tried again', async () => {
  grid();
  const spotify = createFakeSpotify({ start: '/accueil', albums: [X], discographies: [{ ...band, imageUrl: null, releases: [] }] });
  const read = spotify.discography.bind(spotify);
  let down = true;
  spotify.discography = (u: string) => (down ? Promise.reject(new Error('offline')) : read(u));
  stop = startDrops(spotify);
  await fireEvent.click(document.querySelector('.acc-card')!);
  await fireEvent.contextMenu(await screen.findByText('Harbour one'));
  ask();
  const again = await screen.findByRole('button', { name: 'Try again' });
  down = false;
  await fireEvent.click(again);
  expect(await screen.findByText(/Nothing on the shelf/)).toBeTruthy();
});

it('Full discography with nothing open is left to its page', () => {
  grid();
  stop = startDrops(createFakeSpotify({ start: '/accueil', albums: [X] }));
  expect(ask()).toBe(true);
});

it.each([
  ['drop', false, false],
  ['sleeve', false, false],
  ['pull', false, true],
  ['pull', true, false],
] as const)("an album opening in the %s (fill the view: %s): Spotify's pages float: %s", (opens, fill, floats) => {
  setAlbumOpens(opens);
  setFillView(fill);
  grid();
  const spotify = createFakeSpotify({ start: '/accueil' });
  stop = startSleeve(spotify);
  for (const page of ['/user/me', '/artist/x']) {
    spotify.navigate(page);
    expect(document.body.classList.contains('nib-sleeve')).toBe(floats);
  }
  expect(!!document.querySelector('.nib-home-under')).toBe(floats);
});

describe('a page of Spotify’s coming in', () => {
  const faded: Element[] = [];
  const own = Element.prototype.animate;
  beforeEach(() => {
    faded.length = 0;
    Element.prototype.animate = function () {
      faded.push(this);
      return { finished: new Promise(() => {}) } as unknown as Animation;
    };
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><main><div id="old"></div></main></div></div>';
  });
  afterEach(() => void (Element.prototype.animate = own));
  const put = () => document.querySelector('main')!.insertAdjacentHTML('beforeend', '<section id="new"><div id="in"></div></section>');

  it('fades up once, whole, and so does the page you go back to', async () => {
    const spotify = createFakeSpotify({ start: '/search' });
    stop = startArrivals(spotify);
    spotify.navigate('/user/me');
    put();
    await Promise.resolve();
    document.querySelector('#in')!.innerHTML = '<p></p>';
    await Promise.resolve();
    expect(faded.map((e) => e.id)).toEqual(['new']);
    spotify.back();
    document.querySelector('main')!.outerHTML = '<main id="anew"><div></div></main>';
    await Promise.resolve();
    expect(faded.map((e) => e.id)).toEqual(['new', 'anew']);
  });

  it('is left alone while a record turns over into it, and when nothing was opened', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startArrivals(spotify);
    put();
    await Promise.resolve();
    document.body.classList.add('nib-flipping');
    spotify.navigate('/album/a');
    put();
    await Promise.resolve();
    expect(faded).toEqual([]);
  });

  it('its wide photo comes with it; a style sheet in it does not count', () => {
    const el = Object.assign(document.createElement('div'), { innerHTML: '<div class="under-main-view"></div><main></main>' });
    expect(arriving(el).map((e) => e.tagName)).toEqual(['MAIN', 'DIV']);
    const main = document.querySelector('main')!;
    main.innerHTML = '<style></style>';
    expect(arriving(main.firstElementChild!)).toEqual([]);
  });
});
