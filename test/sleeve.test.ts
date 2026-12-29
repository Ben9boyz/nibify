// Spotify's own album, playlist and artist pages, in a floating sleeve over the room (as nibify's own pulled-out
// sleeve was): a ✕ in its corner and Esc close it, which is Spotify's Back.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { setAlbumOpens } from '../src/lib/settings.svelte';
import { startSleeve } from '../src/lib/sleeve';
import { HOME_LANDED } from '../src/lib/fly';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

// (Spotify's pages float only when an album opens in Spotify's sleeve; test/goingBack.test.ts has the others)
beforeEach(() => setAlbumOpens('pull'));
afterEach(() => setAlbumOpens('drop'));
const sleeve = () => document.body.classList.contains('nib-sleeve');

describe('the sleeve', () => {
  let stop = () => {};
  beforeEach(() => (document.body.innerHTML = '<div class="Root__main-view"></div>'));
  afterEach(() => stop());

  it('floats on an album, a playlist or an artist page, and not elsewhere', () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    expect(sleeve()).toBe(false);
    for (const page of ['/playlist/p', '/album/a', '/artist/x']) {
      spotify.navigate(page);
      expect(sleeve()).toBe(true);
    }
    spotify.navigate('/search');
    expect(sleeve()).toBe(false);
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('closes with ✕, back to where it opened from', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/playlist/p');
    await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(spotify.location()).toBe('/accueil');
    expect(sleeve()).toBe(false);
  });

  it('and with Esc, unless something else takes Esc or you are typing', async () => {
    document.body.innerHTML = '<div class="Root__main-view"></div><input id="q"><input id="v" type="range">';
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    await fireEvent.keyDown(document.getElementById('q')!, { key: 'Escape' });
    expect(spotify.location()).toBe('/album/a');
    // (the volume touched last: nothing is typed there)
    await fireEvent.keyDown(document.getElementById('v')!, { key: 'Escape' });
    expect(spotify.location()).toBe('/accueil');
  });

  it("dresses an album's cover as nibify's sleeve with its record, turning while it plays", async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify, { everyMs: 5 });
    spotify.navigate('/album/a');
    document.querySelector('.Root__main-view')!.innerHTML =
      '<div class="main-entityHeader-imageContainer"><img data-testid="entity-image" src="pic:a"></div><span data-testid="entityTitle"><h1>Grace</h1></span>';
    await new Promise((r) => setTimeout(r, 30));
    const dressed = document.querySelector('.main-entityHeader-imageContainer.nib-has-sleeve .nib-page-sleeve');
    expect(dressed?.querySelector('.jacket')).toBeTruthy();
    expect(dressed?.querySelector('.vinyl')).toBeTruthy();
    expect(dressed?.querySelector('.vinyl.on')).toBeNull();
    spotify.play([{ ...fakeTrack('Mojo Pin', 'spotify:album:a') }], 'spotify:album:a');
    await new Promise((r) => setTimeout(r, 800));
    expect(dressed?.querySelector('.vinyl.on')).toBeTruthy();
    spotify.navigate('/search');
    expect(document.querySelector('.nib-page-sleeve')).toBeNull();
  });

  it('floats only when pulled out of the 2D view: opened from search or on start, the page fills its whole space', () => {
    const spotify = createFakeSpotify({ start: '/album/a' });
    stop = startSleeve(spotify);
    expect(sleeve()).toBe(false);
    spotify.navigate('/search');
    spotify.navigate('/playlist/p');
    expect(sleeve()).toBe(false);
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('whatever you open from the page in the sleeve floats too: an artist, an album, a profile, a song, a podcast', () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/playlist/p');
    for (const page of ['/artist/x', '/album/a', '/user/u', '/track/t', '/show/s', '/episode/e']) {
      spotify.navigate(page);
      expect(sleeve()).toBe(true);
    }
  });

  it('✕ closes it all the way, from however deep you went, in one move', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/playlist/p');
    spotify.navigate('/artist/x');
    spotify.navigate('/album/a');
    const seen: string[] = [];
    const off = spotify.onNavigate((p) => seen.push(p));
    await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    off();
    expect(seen).toEqual(['/accueil']);
    expect(sleeve()).toBe(false);
  });

  it('an arrow goes one page back, just an arrow, saying where to only as its name; none on the page you pulled out', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify, { everyMs: 5 });
    spotify.navigate('/playlist/p');
    document.querySelector('.Root__main-view')!.innerHTML = '<span data-testid="entityTitle"><h1>Bananas 4 Cats</h1></span>';
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('button', { name: /^Back to/ })).toBeNull();
    spotify.navigate('/artist/x');
    document.querySelector('.Root__main-view')!.innerHTML = '<span data-testid="entityTitle"><h1>beabadoobee</h1></span>';
    await new Promise((r) => setTimeout(r, 20));
    const back = screen.getByRole('button', { name: 'Back to Bananas 4 Cats' });
    expect(back.textContent).toBe('');
    expect(back.title).toBe('Back to Bananas 4 Cats');
    await fireEvent.click(back);
    expect(spotify.location()).toBe('/playlist/p');
    expect(sleeve()).toBe(true);
    expect(screen.queryByRole('button', { name: /^Back to/ })).toBeNull();
    // (and ✕ from there still goes home)
    await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(spotify.location()).toBe('/accueil');
  });
});

describe('the 2D view underneath', () => {
  let stop = () => {};
  const twoD = () => {
    document.body.innerHTML =
      '<div class="Root__main-view"><div class="main-view-container"><div class="main-view-container__scroll-node"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a" id="c1"><div class="acc-cover" style="visibility: hidden"></div><span>Grace</span></div></div></div></div></div>';
  };
  afterEach(() => stop());
  const under = () => document.querySelector<HTMLElement>('.nib-home-under');

  it('opened from the 2D view, a still copy of it lies under the sleeve, the album still out of its slot', () => {
    twoD();
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    // (Spotify then swaps the 2D view for its page)
    document.querySelector('.main-view-container')!.innerHTML = '<section data-testid="album-page"></section>';
    expect(under()?.textContent).toContain('Grace');
    expect(under()!.parentElement!.matches('.Root__main-view')).toBe(true);
    // seen, not used: nothing takes the copy for the real 2D view
    expect(under()!.querySelector('[data-uri], [id]')).toBeNull();
    expect(under()!.querySelector<HTMLElement>('.nib-home-copy')!.inert).toBe(true);
    expect(under()!.querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('hidden');
  });

  it('is drawn right at once: covers shown straight away, scrolled where you were', () => {
    twoD();
    document.querySelector('.acc-card')!.insertAdjacentHTML('beforeend', '<img loading="lazy" src="cover:a">');
    const scroller = document.querySelector<HTMLElement>('.main-view-container__scroll-node')!;
    scroller.scrollTop = 640;
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(under()!.querySelector('img')!.hasAttribute('loading')).toBe(false);
    const copied = under()!.querySelector<HTMLElement>('.main-view-container__scroll-node')!;
    expect(copied.scrollTop).toBe(640);
    // (laid out by the same styles as the real one: it keeps its classes)
    expect(under()!.querySelector('.nib-home-copy')!.classList.contains('main-view-container')).toBe(true);
  });

  it('with the window made another size, it lies as it is laid out now, not moved to where its cards were', async () => {
    twoD();
    let width = 1000;
    let left = 40;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return (this.matches('.Root__main-view') ? { left: 0, top: 0, width, height: 700, bottom: 700 } : { left: this.closest('.nib-home-under') ? left : 40, top: 80, width: 160, height: 160, bottom: 240 }) as DOMRect;
    });
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    const copy = under()!.querySelector<HTMLElement>('.nib-home-copy')!;
    const change = async () => {
      document.querySelector('.Root__main-view')!.append(document.createElement('i'));
      await new Promise((r) => setTimeout(r, 40));
    };
    left = 43; // (nudged by Spotify's page coming in: put back)
    await change();
    expect(copy.style.translate).toMatch(/^-3px/);
    width = 700;
    left = 220;
    await change();
    expect(copy.style.translate).toBe('');
    vi.restoreAllMocks();
  });

  it('stays while you go on to another page in the sleeve', () => {
    twoD();
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    spotify.navigate('/artist/x');
    expect(under()).toBeTruthy();
  });

  it('going home, it stays over the 2D view Spotify draws again, its dim fading, until that has its covers and the record is home', async () => {
    twoD();
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    under()!.classList.add('dim');
    // (Spotify's page, then back: the 2D view is drawn again, empty at first)
    document.querySelector('.Root__main-view .main-view-container')!.innerHTML = '<p>Loading…</p>';
    spotify.navigate('/accueil');
    expect(under()!.classList.contains('leaving')).toBe(true);
    expect(under()!.classList.contains('dim')).toBe(false);
    await new Promise((r) => setTimeout(r, 50));
    expect(under()!.classList.contains('gone')).toBe(false);
    document.querySelector('.Root__main-view .main-view-container')!.innerHTML = '<div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div>';
    dispatchEvent(new Event(HOME_LANDED));
    await waitFor(() => expect(under()?.classList.contains('gone')).toBe(true));
    await waitFor(() => expect(under()).toBeNull());
  });

  it('scrolled or pressed at home, it goes as soon as the 2D view is drawn; a view with nothing to show counts', async () => {
    twoD();
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    document.querySelector('.Root__main-view .main-view-container')!.innerHTML = '<p>Loading…</p>';
    spotify.navigate('/accueil');
    dispatchEvent(new Event('wheel'));
    expect(under()!.classList.contains('gone')).toBe(false);
    document.querySelector('.Root__main-view .main-view-container')!.innerHTML = '<div class="acc-page"><div class="acc-empty">Nothing here</div></div>';
    await waitFor(() => expect(under()?.classList.contains('gone')).toBe(true), { timeout: 300 });
  });

  it('going anywhere else, it goes at once', () => {
    twoD();
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    spotify.navigate('/search');
    expect(under()).toBeNull();
  });

  it('a click on it closes the sleeve, back to the 2D view', async () => {
    twoD();
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    await fireEvent.click(under()!);
    expect(spotify.location()).toBe('/accueil');
  });

  it('opened from anywhere else, the room alone is underneath', () => {
    twoD();
    const spotify = createFakeSpotify({ start: '/search' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(under()).toBeNull();
  });
});

describe('the copy lines up with the real 2D view', () => {
  afterEach(() => vi.restoreAllMocks());
  it('is moved so a card you could see sits exactly where it was on screen', () => {
    document.body.innerHTML =
      '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div></div></div>';
    const rect = (left: number, top: number, size = 100) => ({ left, top, right: left + size, bottom: top + size, width: size, height: size, x: left, y: top, toJSON() {} }) as DOMRect;
    // the real card at (300, 220); the same card in the copy, laid out a little differently, at (290, 180)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (!this.matches('.acc-card')) return rect(0, 0);
      // (as a browser does: a copy that isn't shown yet has no place at all)
      if (this.closest('.nib-home-under')) return document.body.classList.contains('nib-sleeve') ? rect(290, 180) : rect(0, 0, 0);
      return rect(300, 220);
    });
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(document.querySelector<HTMLElement>('.nib-home-copy')!.style.translate).toBe('10px 40px');
    stop();
  });

  it('a copy that measures as nowhere is left where it is, never thrown across the screen', () => {
    document.body.innerHTML =
      '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div></div></div>';
    const rect = (left: number, top: number, size = 100) => ({ left, top, right: left + size, bottom: top + size, width: size, height: size, x: left, y: top, toJSON() {} }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.closest('.nib-home-under') ? rect(0, 0, 0) : rect(300, 220);
    });
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(document.querySelector<HTMLElement>('.nib-home-copy')!.style.translate).toBe('');
    stop();
  });
});

describe('the dim under the sleeve', () => {
  it('waits until the real 2D view has gone, then fades in', async () => {
    document.body.innerHTML =
      '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div></div></div>';
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    const under = document.querySelector('.nib-home-under')!;
    await new Promise((r) => setTimeout(r, 60));
    // (Spotify is still loading its page: the real 2D view is on top)
    expect(under.classList.contains('dim')).toBe(false);
    document.querySelector('.main-view-container')!.innerHTML = '<section data-testid="album-page"></section>';
    await waitFor(() => expect(under.classList.contains('dim')).toBe(true));
    stop();
  });

  it('dims as the cover turns over, which hides the real 2D view', async () => {
    document.body.innerHTML =
      '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div></div></div>';
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    document.body.classList.add('nib-flipping');
    spotify.navigate('/album/a');
    await waitFor(() => expect(document.querySelector('.nib-home-under')!.classList.contains('dim')).toBe(true));
    document.body.classList.remove('nib-flipping');
    stop();
  });
});

describe('the real 2D view, while Spotify loads its page', () => {
  afterEach(() => vi.restoreAllMocks());
  it('is measured for the copy before the sleeve comes on (the sleeve never squeezes it)', () => {
    document.body.innerHTML =
      '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div></div></div>';
    const seen: boolean[] = [];
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.matches('.acc-card') && !this.closest('.nib-home-under')) seen.push(document.body.classList.contains('nib-sleeve'));
      return { left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10, x: 0, y: 0, toJSON() {} } as DOMRect;
    });
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((on) => !on)).toBe(true);
    stop();
  });
});

describe('the dim, wherever Spotify keeps the 2D view', () => {
  it("waits for the real 2D view even when it isn't in Spotify's usual container", async () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="holder"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div></div></div>';
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    const under = document.querySelector('.nib-home-under')!;
    await new Promise((r) => setTimeout(r, 60));
    expect(under.classList.contains('dim')).toBe(false);
    document.querySelector('.holder')!.innerHTML = '<section data-testid="album-page"></section>';
    await waitFor(() => expect(under.classList.contains('dim')).toBe(true));
    stop();
  });
});

describe("Spotify's parts the sleeve dresses, found by what they are, whatever Spotify names them", () => {
  afterEach(() => vi.restoreAllMocks());
  it('its top bar (a low strip across the top beside the page) and the column names that stick as you scroll', () => {
    document.body.innerHTML = `<div class="Root__main-view">
      <header class="xQ8rB"><button>Play</button></header>
      <div class="main-view-container"><div role="grid"><div class="kk22" style="position: sticky"><div role="row"><div role="columnheader">Title</div></div></div></div></div>
      <div class="tall-thing"></div>
    </div>`;
    const rect = (top: number, height: number) => ({ left: 0, top, right: 900, bottom: top + height, width: 900, height, x: 0, y: top, toJSON() {} }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.matches('.Root__main-view')) return rect(60, 800);
      if (this.matches('header')) return rect(60, 64);
      return rect(60, 800);
    });
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    spotify.navigate('/playlist/p');
    expect(document.querySelector('header')!.classList.contains('nib-topbar')).toBe(true);
    expect(document.querySelector('.tall-thing')!.classList.contains('nib-topbar')).toBe(false);
    expect(document.querySelector('.kk22')!.classList.contains('nib-colheads')).toBe(true);
    // (and let go of once the sleeve closes)
    spotify.navigate('/search');
    expect(document.querySelector('.nib-topbar, .nib-colheads')).toBeNull();
    stop();
  });
});

describe("a record's page in its own colours", () => {
  it('shows in them the moment Spotify draws it, when they were read as the record was taken out', async () => {
    const room = await import('../src/lib/room.svelte');
    const own = { scheme: 'light' as const, vars: { '--nib-room': '#f0e0e8', '--nib-page-cover': 'url("data:image/webp;base64,AAA")' } };
    const warm = vi.spyOn(room, 'pageRoomNow').mockImplementation((uri) => (uri === 'spotify:album:beatopia' ? own : null));
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"></div></div>';
    const spotify = createFakeSpotify({ start: '/accueil' });
    // (the tick far off: only the page being drawn may paint it)
    const stop = startSleeve(spotify, { everyMs: 60_000 });
    spotify.navigate('/album/beatopia');
    document.querySelector('.main-view-container')!.innerHTML = '<section data-testid="album-page"></section>';
    await Promise.resolve();
    const page = document.querySelector<HTMLElement>('.main-view-container')!;
    expect(page.dataset.nibPage).toBe('light');
    expect(page.style.getPropertyValue('--nib-page-cover')).toContain('data:image');
    stop();
    warm.mockRestore();
  });
});

describe("an artist's photo as the page scrolls", () => {
  let stop = () => {};
  afterEach(() => stop());
  it("fades whether or not its picture could be read: the main view is marked as the artist's at once, and the photo is told how far it's scrolled", async () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="under-main-view"></div><div class="scroller" style="overflow:auto"><div class="main-view-container"></div></div></div>';
    const spotify = createFakeSpotify({ start: '/search' });
    stop = startSleeve(spotify, { everyMs: 5 });
    spotify.navigate('/artist/x');
    const main = document.querySelector<HTMLElement>('.Root__main-view')!;
    await waitFor(() => expect(main.dataset.nibOwn).toBe('artist'));
    const scroller = document.querySelector<HTMLElement>('.scroller')!;
    scroller.scrollTop = 180;
    scroller.dispatchEvent(new Event('scroll'));
    await waitFor(() => expect(document.querySelector<HTMLElement>('.under-main-view')!.style.getPropertyValue('--nib-scrolled')).toBe('0.5'));
    spotify.navigate('/search');
    await waitFor(() => expect(main.dataset.nibOwn).toBeUndefined());
  });
});

describe("on from the sleeve to an artist's discography (compact's right-click)", () => {
  it("lets the 2D view's copy go at once: it isn't the way home", () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"><div class="acc-card" data-uri="spotify:album:a"></div></div></div></div>';
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(document.querySelector('.nib-home-under')).not.toBeNull();
    spotify.navigate('/accueil/discographie/sea');
    expect(document.querySelector('.nib-home-under')).toBeNull();
    expect(document.body.classList.contains('nib-sleeve')).toBe(false);
    stop();
  });
});

it("the colours of an open drop-down and of nibify's sleeve stay on as the pages are looked at again", async () => {
  document.body.innerHTML = '<div class="Root__main-view"></div><div class="nib-drop" data-nib-page="dark"></div><div class="nib-pull" data-nib-page="dark"></div><div id="old" data-nib-page="dark"></div>';
  const stop = startSleeve(createFakeSpotify({ start: '/accueil' }), { everyMs: 5 });
  await new Promise((r) => setTimeout(r, 40));
  expect(document.querySelector<HTMLElement>('#old')!.dataset.nibPage).toBeUndefined();
  expect(document.querySelectorAll('[data-nib-page]').length).toBe(2);
  stop();
});
