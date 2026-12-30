// Spotify's own album, playlist and artist pages in their own picture's room.
import { waitFor } from '@testing-library/svelte';
import { startPageRooms } from '../src/lib/pageRoom';
import { setOpenedOwn } from '../src/lib/settings.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

describe("a record's page in its own colours", () => {
  it('shows in them the moment Spotify draws it, when they were read as it was pressed', async () => {
    const room = await import('../src/lib/room.svelte');
    const own = { scheme: 'light' as const, vars: { '--nib-room': '#f0e0e8', '--nib-page-cover': 'url("data:image/webp;base64,AAA")' } };
    const warm = vi.spyOn(room, 'pageRoomNow').mockImplementation((uri) => (uri === 'spotify:album:beatopia' ? own : null));
    document.body.innerHTML = '<div class="Root__main-view"><header class="main-topBar-container"></header><div class="main-view-container"></div></div>';
    const spotify = createFakeSpotify({ start: '/accueil' });
    // (the tick far off: only the page being drawn may paint it)
    const stop = startPageRooms(spotify, { everyMs: 60_000 });
    spotify.navigate('/album/beatopia');
    document.querySelector('.main-view-container')!.innerHTML = '<section data-testid="album-page"></section>';
    await Promise.resolve();
    const page = document.querySelector<HTMLElement>('.main-view-container')!;
    expect(page.dataset.nibPage).toBe('light');
    expect(page.style.getPropertyValue('--nib-page-cover')).toContain('data:image');
    expect(page.hasAttribute('data-nib-picture')).toBe(true);
    // (the bar with the page's name, beside the page, in the same room)
    const bar = document.querySelector<HTMLElement>('.main-topBar-container')!;
    expect(bar.dataset.nibPage).toBe('light');
    stop();
    warm.mockRestore();
  });
});

describe('with "What plays" chosen for what you open', () => {
  afterEach(() => setOpenedOwn(true));
  it("leaves Spotify's page in the playing song's room, and takes its own off one that's open", async () => {
    const room = await import('../src/lib/room.svelte');
    const own = { scheme: 'light' as const, vars: { '--nib-room': '#f0e0e8' } };
    const now = vi.spyOn(room, 'pageRoomNow').mockReturnValue(own);
    document.body.innerHTML = '<div class="Root__main-view"><header class="main-topBar-container"></header><div class="main-view-container"></div></div>';
    const page = document.querySelector<HTMLElement>('.main-view-container')!;
    const stop = startPageRooms(createFakeSpotify({ start: '/album/beatopia' }), { everyMs: 5 });
    expect(page.dataset.nibPage).toBe('light');
    setOpenedOwn(false);
    await waitFor(() => expect(document.querySelector('[data-nib-page]')).toBeNull());
    expect(page.style.getPropertyValue('--nib-room')).toBe('');
    // (an artist's photo fades as it's scrolled all the same)
    expect(document.querySelector<HTMLElement>('.Root__main-view')!.dataset.nibOwn).toBe('album');
    setOpenedOwn(true);
    await waitFor(() => expect(page.dataset.nibPage).toBe('light'));
    stop();
    now.mockRestore();
  });
});

describe("a page's ground", () => {
  const vars = (c: string) => ({ scheme: 'dark' as const, vars: { '--nib-room': c, '--nib-page-cover': `url("data:image/webp;base64,${c.slice(1)}")` } });
  it("turns from the one before into its own, and keeps the last page's while its own is read", async () => {
    const room = await import('../src/lib/room.svelte');
    const known = new Map([['spotify:album:a', vars('#aa0000')]]);
    const warm = vi.spyOn(room, 'pageRoomNow').mockImplementation((uri) => known.get(uri) ?? null);
    const had = Element.prototype.animate;
    Element.prototype.animate = vi.fn(() => ({ finished: new Promise(() => {}) })) as never;
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><div class="scroll"></div></div></div>';
    const page = document.querySelector<HTMLElement>('.main-view-container')!;
    const layers = () => [...page.querySelectorAll<HTMLElement>('.nib-ground-was')].map((l) => `${l.dataset.of} ${l.style.getPropertyValue('--nib-room')}`.trim());
    const spotify = createFakeSpotify({ start: '/accueil' });
    const stop = startPageRooms(spotify, { everyMs: 5 });
    expect(layers()).toEqual([]);
    spotify.navigate('/album/a');
    await waitFor(() => expect(layers()).toEqual(['window']));
    spotify.navigate('/album/b');
    await new Promise((r) => setTimeout(r, 40));
    expect(page.style.getPropertyValue('--nib-room')).toBe('#aa0000');
    known.set('spotify:album:b', vars('#0000bb'));
    await waitFor(() => expect(layers()).toEqual(['page #aa0000', 'window']));
    expect(page.style.getPropertyValue('--nib-room')).toBe('#0000bb');
    spotify.navigate('/accueil');
    await waitFor(() => expect(layers()[0]).toBe('page #0000bb'));
    expect(page.dataset.nibPage).toBeUndefined();
    stop();
    expect(layers()).toEqual([]);
    warm.mockRestore();
    Element.prototype.animate = had;
  });
});

describe("an artist's photo as the page scrolls", () => {
  let stop = () => {};
  afterEach(() => stop());
  it("fades whether or not its picture could be read: the main view is marked as the artist's at once, and the photo is told how far it's scrolled", async () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="under-main-view"></div><div class="scroller" style="overflow:auto"><div class="main-view-container"></div></div></div>';
    const spotify = createFakeSpotify({ start: '/search' });
    stop = startPageRooms(spotify, { everyMs: 5 });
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

it("the colours of an open drop-down and of nibify's sleeve stay on as the pages are looked at again", async () => {
  document.body.innerHTML = '<div class="Root__main-view"></div><div class="nib-drop" data-nib-page="dark"></div><div class="nib-pull" data-nib-page="dark"></div><div id="old" data-nib-page="dark"></div>';
  const stop = startPageRooms(createFakeSpotify({ start: '/accueil' }), { everyMs: 5 });
  await new Promise((r) => setTimeout(r, 40));
  expect(document.querySelector<HTMLElement>('#old')!.dataset.nibPage).toBeUndefined();
  expect(document.querySelectorAll('[data-nib-page]').length).toBe(2);
  stop();
});
