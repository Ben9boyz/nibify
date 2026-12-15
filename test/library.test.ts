// #15: Spotify's library on the left again, behind a switch, iTunes-style. Off, it looks exactly like today.
import { loadSettings, setFolders, setLibrary, setLikedSongs } from '../src/lib/settings.svelte';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushSync } from 'svelte';
import { startLibrary } from '../src/library.svelte';
import { createFakeSpotify } from '../src/spotify/fake';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import LibraryHead from '../src/parts/LibraryHead.svelte';
import type { LibraryNode } from '../src/spotify/adapter';

const saved = () => JSON.parse(localStorage.getItem('nibify:settings')!);
const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));

describe('the library switch', () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    setLibrary(false);
  });

  it('is off at first, and kept between restarts', () => {
    localStorage.clear();
    expect(loadSettings().library).toBe(false);
    setLibrary(true);
    expect(saved().library).toBe(true);
    expect(loadSettings().library).toBe(true);
  });

  it('marks the body while it is on, in 2D and 3D alike, and leaves no mark when stopped', () => {
    const spotify = createFakeSpotify({ start: '/cd-shelf' });
    stop = startLibrary(spotify);
    flushSync();
    expect(document.body.classList.contains('nib-library')).toBe(false);
    setLibrary(true);
    flushSync();
    expect(document.body.classList.contains('nib-library')).toBe(true);
    spotify.navigate('/accueil');
    flushSync();
    expect(document.body.classList.contains('nib-library')).toBe(true);
    stop();
    stop = () => {};
    expect(document.body.classList.contains('nib-library')).toBe(false);
  });

  it('off, the theme hides the library as today; on, it shows over the 3D view’s hiding too', () => {
    const hide = rules.find((r) => r.sel.includes('#Desktop_LeftSidebar_Id') && /display:\s*none/.test(r.body));
    expect(hide?.sel).toMatch(/body\.nibify:not\(\.nib-library\) #Desktop_LeftSidebar_Id/);
    expect(hide?.sel).toMatch(/body\.nibify:not\(\.nib-library\) \.Root__nav-bar/);
    const show = rules.find((r) => /body\.nibify\.nib-library[^,{]*\.Root__nav-bar/.test(r.sel) && /display:/.test(r.body));
    expect(show?.body).toMatch(/display:\s*(flex|block|grid)\s*!important/);
    // (spotify-reimagined's own hiding, body.cds-hide-sidebar .Root__nav-bar, is outdone by being more particular)
    expect(show?.sel).not.toMatch(/cds-/);
    const columns = rules.find((r) => /body\.nibify\.nib-library[^,{]*\.Root__top-container/.test(r.sel) && /grid-template-columns/.test(r.body));
    expect(columns?.body).not.toMatch(/0px/);
  });
});

// nibify's head above Spotify's list: Liked Songs, Albums, Artists, then a Playlists header with search and Create.

const pl = (name: string, pinned = false): LibraryNode => ({ kind: 'playlist', uri: `spotify:playlist:${name.toLowerCase()}`, name, pinned, imageUrl: null, owner: 'me' });
const LIBRARY: LibraryNode[] = [pl('Rain'), { kind: 'folder', uri: 'spotify:user:me:folder:1', name: '📁 Moods', pinned: false, items: [pl('Sunny'), pl('Rainforest')] }, pl('Dust')];

describe("the library's head", () => {
  afterEach(() => {
    setLikedSongs(true);
    sessionStorage.clear();
  });
  const head = (start = '/accueil') => {
    const spotify = createFakeSpotify({ start, library: LIBRARY });
    render(LibraryHead, { spotify });
    return spotify;
  };
  const rows = () => within(screen.getByRole('navigation', { name: 'Library' })).getAllByRole('button').map((b) => b.textContent?.trim());

  it('has Liked Songs first, above Albums and Artists', () => {
    head();
    expect(rows()).toEqual(['Liked Songs', 'Albums', 'Artists']);
  });

  it("Liked Songs' own switch hides it, kept between restarts", () => {
    setLikedSongs(false);
    expect(saved().likedSongs).toBe(false);
    expect(loadSettings().likedSongs).toBe(false);
    head();
    expect(rows()).toEqual(['Albums', 'Artists']);
  });

  it("Liked Songs and Artists open Spotify's pages", async () => {
    const spotify = head('/cd-shelf');
    await fireEvent.click(screen.getByRole('button', { name: 'Liked Songs' }));
    expect(spotify.location()).toBe('/collection/tracks');
    await fireEvent.click(screen.getByRole('button', { name: 'Artists' }));
    expect(spotify.location()).toBe('/collection/artists');
  });

  it("Albums opens the 2D view on My albums, telling a 2D view already open, too", async () => {
    const spotify = head('/cd-shelf');
    const told = vi.fn();
    window.addEventListener('nibify:accueil-open', told);
    await fireEvent.click(screen.getByRole('button', { name: 'Albums' }));
    expect(spotify.location()).toBe('/accueil');
    expect(sessionStorage.getItem('nibify:accueil-open')).toBe('albums');
    expect(told).toHaveBeenCalledOnce();
    window.removeEventListener('nibify:accueil-open', told);
  });

  it('has a Playlists header with search and Create', () => {
    head();
    expect(screen.getByRole('heading', { name: 'Playlists' })).toBeTruthy();
    expect(screen.getByRole('searchbox', { name: 'Search playlists' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create' })).toBeTruthy();
  });

  it("search finds playlists by name, in folders too, and a click opens Spotify's playlist page", async () => {
    const spotify = head();
    await fireEvent.input(screen.getByRole('searchbox', { name: 'Search playlists' }), { target: { value: 'rain' } });
    const found = await screen.findByRole('list', { name: 'Playlists found' });
    await waitFor(() => expect(within(found).getAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['Rain', 'Rainforest']));
    expect(document.body.classList.contains('nib-library-searching')).toBe(true);
    await fireEvent.click(within(found).getByRole('button', { name: 'Rainforest' }));
    expect(spotify.location()).toBe('/playlist/rainforest');
    await fireEvent.input(screen.getByRole('searchbox', { name: 'Search playlists' }), { target: { value: '' } });
    expect(screen.queryByRole('list', { name: 'Playlists found' })).toBeNull();
    expect(document.body.classList.contains('nib-library-searching')).toBe(false);
  });

  it('Create makes a playlist and opens it, or a folder', async () => {
    const spotify = head();
    await fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await fireEvent.click(within(screen.getByRole('menu')).getByText('Playlist'));
    await waitFor(() => expect(spotify.location()).toMatch(/^\/playlist\//));
    expect((await spotify.libraryTree())[0]).toMatchObject({ kind: 'playlist', name: 'New playlist' });
    await fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await fireEvent.click(within(screen.getByRole('menu')).getByText('Folder'));
    await waitFor(async () => expect((await spotify.libraryTree())[0]).toMatchObject({ kind: 'folder', name: 'New folder' }));
  });
});

describe("the head in Spotify's library", () => {
  let stop = () => {};
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `<nav class="Root__nav-bar"><div id="Desktop_LeftSidebar_Id"><div class="spotify-head">Your Library</div><div role="grid"></div></div></nav>`;
  });
  afterEach(() => {
    stop();
    stop = () => {};
    setLibrary(false);
    vi.useRealTimers();
  });
  const head = () => document.querySelector('.nib-library-head-host');

  it('sits at the top of the library while it shows, comes back after React replaces it, and leaves when it is off', () => {
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(head()).toBeNull();
    setLibrary(true);
    flushSync();
    expect(document.querySelector('#Desktop_LeftSidebar_Id')!.firstElementChild).toBe(head());
    expect(screen.getByRole('navigation', { name: 'Library' })).toBeTruthy();
    document.querySelector('#Desktop_LeftSidebar_Id')!.replaceWith(Object.assign(document.createElement('div'), { id: 'Desktop_LeftSidebar_Id', innerHTML: '<div role="grid"></div>' }));
    vi.advanceTimersByTime(60);
    expect(document.querySelector('#Desktop_LeftSidebar_Id')!.firstElementChild).toBe(head());
    setLibrary(false);
    flushSync();
    expect(head()).toBeNull();
  });
});

// #20: the Folders switch. On, Spotify's own list with its folders; off, nibify's one flat list in its place.
describe('the Folders switch', () => {
  afterEach(() => {
    setFolders(true);
    document.body.className = '';
  });
  const TREE: LibraryNode[] = [pl('Zed'), { kind: 'folder', uri: 'spotify:user:me:folder:2', name: '📁 03. Div 📦', pinned: false, items: [pl('Apple'), pl('Mid', true)] }, pl('banana')];
  const head = () => {
    const spotify = createFakeSpotify({ library: TREE });
    render(LibraryHead, { spotify });
    return spotify;
  };

  it('is on at first, and kept between restarts', () => {
    localStorage.clear();
    expect(loadSettings().folders).toBe(true);
    setFolders(false);
    expect(saved().folders).toBe(false);
    expect(loadSettings().folders).toBe(false);
  });

  it("on, Spotify's own list shows, with its folders", () => {
    head();
    expect(screen.queryByRole('list', { name: 'All playlists' })).toBeNull();
    expect(document.body.classList.contains('nib-library-flat')).toBe(false);
  });

  it("off, every playlist in one list by its own name, pinned first, in place of Spotify's", async () => {
    setFolders(false);
    const spotify = head();
    const list = await screen.findByRole('list', { name: 'All playlists' });
    await waitFor(() => expect(within(list).getAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['Mid', 'Apple', 'banana', 'Zed']));
    expect(document.body.classList.contains('nib-library-flat')).toBe(true);
    await fireEvent.click(within(list).getByRole('button', { name: 'Apple' }));
    expect(spotify.location()).toBe('/playlist/apple');
  });

  it('off, search looks through the flat list', async () => {
    setFolders(false);
    head();
    await screen.findByRole('list', { name: 'All playlists' });
    await fireEvent.input(screen.getByRole('searchbox', { name: 'Search playlists' }), { target: { value: 'an' } });
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Playlists found' })).getAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['banana']));
    expect(screen.queryByRole('list', { name: 'All playlists' })).toBeNull();
  });

});

// Spotify 1.3.13's library, as the owner's Report shows it (#15): its header (Your Library, Create, Expand), its
// filter chips, its sort and search row, then the list. The theme applied as Spotify would.
describe("Spotify's library, made iTunes-style", () => {
  let stop = () => {};
  let style: HTMLStyleElement;
  const LIB = `
    <div class="Root__nav-bar" id="Desktop_LeftSidebar_Id">
      <nav class="main-navBar-mainNav" aria-label="Main"><div class="main-yourLibraryX-libraryContainer">
        <div>
          <header class="main-yourLibraryX-header"><button aria-label="Create">Create</button></header>
          <div class="main-yourLibraryX-filterArea"><div aria-label="Filter options">
            <div class="e-101111-legacy-chip" role="checkbox" aria-checked="false" aria-label="Playlists"><span>Playlists</span></div>
            <div class="e-101111-legacy-chip" role="checkbox" aria-checked="false" aria-label="Podcasts"><span>Podcasts</span></div>
          </div></div>
        </div>
        <div class="main-yourLibraryX-libraryItemContainer"><div class="main-yourLibraryX-libraryRootlist">
          <div class="main-yourLibraryX-rootListHeader"><div class="main-yourLibraryX-libraryFilter">
            <div class="x-filterBox-filterInputContainer"><input class="x-filterBox-filterInput"></div>
            <button class="view" aria-label="Recents, Compact grid view">Recents</button>
          </div></div>
          <ul aria-label="Your Library"><li>a playlist</li></ul>
        </div></div>
      </div></nav>
    </div>`;
  beforeEach(() => {
    vi.useFakeTimers();
    style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    document.body.className = 'nibify';
    document.body.innerHTML = LIB;
    // (Spotify's chip: pressed, it says so)
    document.querySelectorAll<HTMLElement>('[role="checkbox"]').forEach((c) => c.addEventListener('click', () => c.setAttribute('aria-checked', String(c.getAttribute('aria-checked') !== 'true'))));
  });
  afterEach(() => {
    stop();
    stop = () => {};
    setLibrary(false);
    setFolders(true);
    style.remove();
    document.body.className = '';
    vi.useRealTimers();
  });
  const shown = (sel: string) => getComputedStyle(document.querySelector(sel)!).display !== 'none';
  const chip = (name: string) => document.querySelector(`[aria-label="${name}"][role="checkbox"]`)!;

  it('off, the library is hidden, as today', () => {
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('.Root__nav-bar')).toBe(false);
  });

  it("on, Spotify's header, chips and own search go, and its list shows playlists only (its own Playlists filter, chosen once)", () => {
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('.Root__nav-bar')).toBe(true);
    expect(shown('.main-yourLibraryX-header')).toBe(false);
    expect(shown('.main-yourLibraryX-filterArea')).toBe(false);
    expect(shown('.x-filterBox-filterInputContainer')).toBe(false);
    // (Spotify's sort and view picker stays: the list shows as chosen there, grid or list)
    expect(shown('.main-yourLibraryX-rootListHeader')).toBe(true);
    expect(shown('.main-yourLibraryX-rootListHeader button.view')).toBe(true);
    expect(shown('.main-yourLibraryX-libraryItemContainer')).toBe(true);
    expect(chip('Playlists').getAttribute('aria-checked')).toBe('true');
    expect(chip('Podcasts').getAttribute('aria-checked')).toBe('false');
    // (chosen once: not pressed again, which would undo it)
    vi.advanceTimersByTime(200);
    expect(chip('Playlists').getAttribute('aria-checked')).toBe('true');
  });

  it('chooses the Playlists filter again when React draws the library afresh without it', () => {
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    document.body.innerHTML = LIB;
    const fresh = chip('Playlists') as HTMLElement;
    fresh.addEventListener('click', () => fresh.setAttribute('aria-checked', 'true'));
    vi.advanceTimersByTime(60);
    expect(fresh.getAttribute('aria-checked')).toBe('true');
  });

  it("leaves a chip alone that doesn't say whether it's chosen (pressing it blind could undo the filter)", () => {
    chip('Playlists').removeAttribute('aria-checked');
    const pressed = vi.fn();
    chip('Playlists').addEventListener('click', pressed);
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    vi.advanceTimersByTime(200);
    expect(pressed).not.toHaveBeenCalled();
  });

  it("with Folders off, Spotify's list gives way to nibify's flat one", () => {
    setLibrary(true);
    setFolders(false);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('.main-navBar-mainNav')).toBe(false);
    expect(shown('.nib-library-head-host')).toBe(true);
  });
});
