// #15: Spotify's library on the left again, behind a switch, iTunes-style. Off, it looks exactly like today.
import { loadSettings, setFolders, setHome, setLibrary } from '../src/lib/settings.svelte';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushSync } from 'svelte';
import { startLibrary } from '../src/library.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import LibraryHead from '../src/parts/LibraryHead.svelte';
import { dressCards, tiltFor } from '../src/twod/cards';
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

  it("with Spotify's Home it's Spotify's own library, whatever nibify's is set to", () => {
    document.body.innerHTML = '<div id="Desktop_LeftSidebar_Id"><div class="main-yourLibraryX-filterArea"><button aria-label="Playlists" aria-checked="false"></button></div><div class="main-yourLibraryX-rootListHeader"></div></div>';
    const chip = document.querySelector<HTMLElement>('[aria-label="Playlists"]')!;
    chip.onclick = () => chip.setAttribute('aria-checked', String(chip.getAttribute('aria-checked') !== 'true'));
    const has = (c: string) => document.body.classList.contains(c);
    setLibrary(true);
    stop = startLibrary(createFakeSpotify());
    flushSync();
    expect([has('nib-left'), has('nib-library'), chip.getAttribute('aria-checked')]).toEqual([true, true, 'true']);
    setHome('spotify');
    flushSync();
    expect([has('nib-left'), has('nib-library'), has('nib-library-own')]).toEqual([true, false, false]);
    expect(document.querySelector('.nib-library-head-host, .nib-library-view-host')).toBeNull();
    // (its list whole again, not held to playlists)
    expect(chip.getAttribute('aria-checked')).toBe('false');
    setLibrary(false);
    flushSync();
    expect(has('nib-left')).toBe(true);
    setHome('nibify');
    flushSync();
    expect(has('nib-left')).toBe(false);
  });

  it('off, the theme hides the library as today; on, it shows over the 3D view’s hiding too', () => {
    const hide = rules.find((r) => r.sel.includes('#Desktop_LeftSidebar_Id') && /display:\s*none/.test(r.body));
    expect(hide?.sel).toMatch(/body\.nibify:not\(\.nib-left\) #Desktop_LeftSidebar_Id/);
    expect(hide?.sel).toMatch(/body\.nibify:not\(\.nib-left\) \.Root__nav-bar/);
    const show = rules.find((r) => /body\.nibify\.nib-left[^,{]*\.Root__nav-bar/.test(r.sel) && /display:/.test(r.body));
    expect(show?.body).toMatch(/display:\s*(flex|block|grid)\s*!important/);
    // (spotify-reimagined's own hiding, body.cds-hide-sidebar .Root__nav-bar, is outdone by being more particular)
    expect(show?.sel).not.toMatch(/cds-/);
    const columns = rules.find((r) => /body\.nibify\.nib-left[^,{]*\.Root__top-container/.test(r.sel) && /grid-template-columns/.test(r.body));
    expect(columns?.body).not.toMatch(/0px/);
  });
});

// nibify's head above Spotify's list: Liked Songs, Albums, Artists, then a Playlists header with search and Create.

const pl = (name: string, pinned = false): LibraryNode => ({ kind: 'playlist', uri: `spotify:playlist:${name.toLowerCase()}`, name, pinned, imageUrl: null, owner: 'me' });
const LIBRARY: LibraryNode[] = [pl('Rain'), { kind: 'folder', uri: 'spotify:user:me:folder:1', name: '📁 Moods', pinned: false, items: [pl('Sunny'), pl('Rainforest')] }, pl('Dust')];

describe("the library's head", () => {
  afterEach(() => {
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

  const collapseButton = () => {
    document.body.insertAdjacentHTML('beforeend', `<header class="main-yourLibraryX-header"><button aria-label="Collapse Your Library"></button></header>`);
    const collapse = vi.fn();
    document.querySelector('[aria-label="Collapse Your Library"]')!.addEventListener('click', collapse);
    return collapse;
  };

  it("with the collapse switch off (at first), Albums and Artists leave Spotify's library open", async () => {
    const collapse = collapseButton();
    head('/cd-shelf');
    await fireEvent.click(screen.getByRole('button', { name: 'Albums' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Artists' }));
    expect(collapse).not.toHaveBeenCalled();
    document.querySelector('.main-yourLibraryX-header')!.remove();
  });


  it('ends in a Playlists header over Spotify\'s search and the list, gone while the library is collapsed (the owner\'s ask)', () => {
    head();
    const h = screen.getByRole('heading', { name: 'Playlists' });
    // (under the Albums and Artists rows, not among them)
    expect(h.closest('nav')).toBeNull();
    expect(h.previousElementSibling?.matches('nav.nib-library-head')).toBe(true);
    expect(h.classList.contains('nib-playlists-head')).toBe(true);
  });

  it("has no search or Create of its own: Spotify's are used", () => {
    head();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create' })).toBeNull();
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

// #20: the Folders switch, kept between restarts (what it does: below, on Spotify's library)
describe('the Folders switch', () => {
  afterEach(() => setFolders(true));
  it('is on at first, and kept between restarts', () => {
    localStorage.clear();
    expect(loadSettings().folders).toBe(true);
    setFolders(false);
    expect(saved().folders).toBe(false);
    expect(loadSettings().folders).toBe(false);
  });
});

describe("Spotify's library, made iTunes-style", () => {
  let stop = () => {};
  let style: HTMLStyleElement;
  const LIB = `
    <div class="Root__nav-bar" id="Desktop_LeftSidebar_Id">
      <nav class="main-navBar-mainNav" aria-label="Main"><div class="main-yourLibraryX-libraryContainer">
        <div>
          <header class="main-yourLibraryX-header"><div class="main-yourLibraryX-headerContent">
            <div class="main-yourLibraryX-collapseButton"><button aria-label="Collapse Your Library"><h1>Your Library</h1></button></div>
            <div><button class="create" aria-label="Create">Create</button><button aria-label="Expand Your Library">⤢</button></div>
          </div></header>
          <div class="main-yourLibraryX-filterArea"><div aria-label="Filter options">
            <div class="e-101111-legacy-chip" role="checkbox" aria-checked="false" aria-label="Playlists"><span>Playlists</span></div>
            <div class="e-101111-legacy-chip" role="checkbox" aria-checked="false" aria-label="Podcasts"><span>Podcasts</span></div>
          </div></div>
        </div>
        <div class="main-yourLibraryX-libraryItemContainer"><div class="main-yourLibraryX-libraryRootlist">
          <div class="main-yourLibraryX-rootListHeader"><div class="main-yourLibraryX-libraryFilter">
            <div class="x-filterBox-filterInputContainer"><input class="x-filterBox-filterInput"></div>
            <button class="view" aria-label="Recents, List view"><span class="e-101111-text">Recents</span><span class="e-101111-button__icon-wrapper"><svg></svg></span></button>
          </div></div>
          <div class="spotify-list"><ul aria-label="Your Library"><li>a playlist</li></ul></div>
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

  // (the owner's Mac Report: the chips' row has only a hashed class there, no main-yourLibraryX-filterArea)
  it("on the Mac too: Spotify's chips go, found by their place after its header, and its Playlists filter is chosen", () => {
    document.body.innerHTML = LIB.replace('class="main-yourLibraryX-filterArea"', 'class="ziR6"');
    document.querySelectorAll<HTMLElement>('[role="checkbox"]').forEach((c) => c.addEventListener('click', () => c.setAttribute('aria-checked', String(c.getAttribute('aria-checked') !== 'true'))));
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('.ziR6')).toBe(false);
    expect(shown('.main-yourLibraryX-header')).toBe(true);
    expect(chip('Playlists').getAttribute('aria-checked')).toBe('true');
  });

  it('off, the library is hidden, as today', () => {
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('.Root__nav-bar')).toBe(false);
  });

  it("on, Spotify's chips go; its search, sort and view picker, and Create stay; nibify's list takes its list's place (its own Playlists filter still chosen once)", () => {
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('.Root__nav-bar')).toBe(true);
    expect(shown('.main-yourLibraryX-filterArea')).toBe(false);
    expect(shown('.x-filterBox-filterInputContainer')).toBe(true);
    expect(shown('.main-yourLibraryX-rootListHeader button.view')).toBe(true);
    expect(shown('.main-yourLibraryX-header button.create')).toBe(true);
    // (Your Library's own collapse and expand: gone, nibify.css)
    expect(shown('[aria-label="Expand Your Library"]')).toBe(false);
    expect(shown('[aria-label="Collapse Your Library"]')).toBe(false);
    expect(shown('.spotify-list')).toBe(false);
    expect(shown('.nib-library-view-host')).toBe(true);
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


  it("inside one of Spotify's folders, its Go back and the folder's name go (nibify's list has its own Back); its More options goes", () => {
    document.querySelector('.main-yourLibraryX-collapseButton')!.insertAdjacentHTML('beforeend', `
      <button class="back" aria-label="Go back"><span class="ic"><svg></svg></span></button>
      <div><button class="folder" aria-label="Mikser"><h2>Mikser</h2></button></div>`);
    document.querySelector('.main-yourLibraryX-header button.create')!.insertAdjacentHTML('afterend', `
      <span><button class="more" aria-label="More options for Mikser">…</button></span>`);
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('button.back')).toBe(false);
    // (the folder's name: its wrapper goes)
    expect(getComputedStyle(document.querySelector('button.folder')!.parentElement!).display).toBe('none');
    expect(shown('button.more')).toBe(false);
  });

  it("Spotify's header and its search, sort and view row make one row: the header lies over the row, which stays at the top", () => {
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(getComputedStyle(document.querySelector('.main-yourLibraryX-header')!).position).toBe('absolute');
    expect(getComputedStyle(document.querySelector('.main-yourLibraryX-rootListHeader')!).position).toBe('sticky');
  });

  it("the sort and view picker shows its icon only; the head and the list share one ground (Report 7)", () => {
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('button.view .e-101111-text')).toBe(false);
    expect(shown('button.view .e-101111-button__icon-wrapper')).toBe(true);
    const ground = rules.find((r) => r.sel.includes('body.nibify.nib-left') && r.sel.includes('.Root__nav-bar') && !r.sel.includes('data-nib-look') && /background/.test(r.body));
    expect(ground?.body).toMatch(/var\(--nib-card\)/);
  });

  it("inside a folder, More options' wrapper goes too, so Create keeps its place; nothing pulls Go back over the search (Report 8)", () => {
    document.querySelector('.main-yourLibraryX-collapseButton')!.insertAdjacentHTML('beforeend', `
      <div class="wrap" style="margin-left: -30px; position: relative; left: -30px; transform: translateX(-30px)"><button class="back" aria-label="Go back" style="position: absolute; left: -30px; transform: translateX(-30px); margin-left: -30px"><svg></svg></button></div>`);
    document.querySelector('.main-yourLibraryX-header button.create')!.insertAdjacentHTML('afterend', `
      <span class="more-wrap"><button class="more" aria-label="More options for Mikser">…</button></span>`);
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    expect(shown('span.more-wrap')).toBe(false);
    for (const sel of ['.wrap', 'button.back']) {
      const s = getComputedStyle(document.querySelector(sel)!);
      expect([sel, s.position, s.left, s.transform, s.marginLeft]).toEqual([sel, 'static', 'auto', 'none', '0px']);
    }
  });

  it("Spotify's text in the library takes the room's ink and muted ink; its cards' grey boxes, shadows and black hover go (Report 8)", () => {
    document.querySelector('.spotify-list ul')!.innerHTML = `
      <li><div class="e-101111-legacy-box--tinted card"><div class="main-cardImage-imageWrapper" style="background-color: rgb(51, 51, 51); box-shadow: 0 8px 24px black"><img src="x"></div>
        <p class="encore-internal-color-text-base t1">Rain</p><p class="encore-internal-color-text-subdued t2">Playlist</p></div></li>`;
    setLibrary(true);
    stop = startLibrary(createFakeSpotify(), { everyMs: 50 });
    flushSync();
    const token = (name: string) => {
      const probe = Object.assign(document.createElement('i'), { style: `color: var(${name})` });
      document.body.appendChild(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    };
    expect(token('--nib-ink')).not.toBe(token('--nib-muted'));
    expect(getComputedStyle(document.querySelector('.t1')!).color).toBe(token('--nib-ink'));
    expect(getComputedStyle(document.querySelector('.t2')!).color).toBe(token('--nib-muted'));
    const wrap = getComputedStyle(document.querySelector('.main-cardImage-imageWrapper')!);
    expect(wrap.backgroundColor).not.toBe('rgb(51, 51, 51)');
    expect(wrap.boxShadow).toBe('none');
    const hover = rules.find((r) => r.sel.includes('body.nibify.nib-left') && r.sel.includes('legacy-box--tinted') && r.sel.includes(':hover'));
    expect(hover?.body).toMatch(/background[^;]*var\(--nib-glass/);
    // (Spotify's own colour variables, which its hovers and text are made of, in the room's too)
    const vars = rules.find((r) => r.sel.includes('body.nibify.nib-left') && /--background-tinted-highlight/.test(r.body));
    expect(vars?.body).toMatch(/--text-base:\s*var\(--nib-ink\)/);
  });

  // nibify's own grid (the owner's ask, Report 8), while Spotify's sort and view picker says grid
  const GRID_TREE: LibraryNode[] = [
    { ...pl('Rain'), imageUrl: 'https://i.scdn.co/image/rain' } as LibraryNode,
    { kind: 'folder', uri: 'spotify:user:me:folder:1', name: 'Moods', pinned: false, items: [{ ...pl('Sunny'), imageUrl: 'https://i.scdn.co/image/sunny' } as LibraryNode, pl('Breeze')] },
    pl('Dust'),
  ];
  const pick = (label: string) => document.querySelector('button.view')!.setAttribute('aria-label', label);
  const grid = () => screen.queryByRole('list', { name: 'Playlists' });
  const tiles = () => [...grid()!.querySelectorAll('button.open')].map((b) => b.getAttribute('aria-label'));
  const beginGrid = (label = 'Recents, Grid view') => {
    pick(label);
    setLibrary(true);
    const spotify = createFakeSpotify({ library: GRID_TREE });
    stop = startLibrary(spotify, { everyMs: 50 });
    flushSync();
    return spotify;
  };

  it('the playlist playing is marked in the list, and the folder it is in; its button pauses it, and goes on', async () => {
    const spotify = beginGrid('Recents, Default list view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    const item = (uri: string) => grid()!.querySelector(`[data-uri="${uri}"]`)!;
    const [rain, moods] = [GRID_TREE[0]!, GRID_TREE[1]!];
    expect(grid()!.querySelectorAll('.playing, .holds, .now')).toHaveLength(0);
    const playing = vi.spyOn(spotify, 'nowPlaying');
    const now = (contextUri: string, paused: boolean) => {
      playing.mockReturnValue({ ...createFakeSpotify().nowPlaying(), track: fakeTrack('Song'), contextUri, paused });
      spotify.togglePlay();
      flushSync();
    };
    now(rain.uri, false);
    expect(item(rain.uri).querySelector('.open')!.getAttribute('aria-current')).toBe('true');
    expect(item(rain.uri).querySelector('.now')).not.toBeNull();
    expect(item(moods.uri).classList.contains('holds')).toBe(false);
    const toggled = vi.spyOn(spotify, 'togglePlay').mockImplementation(() => {});
    await fireEvent.click(within(item(rain.uri) as HTMLElement).getByRole('button', { name: 'Pause Rain' }));
    expect(toggled).toHaveBeenCalledTimes(1);
    toggled.mockRestore();
    now(rain.uri, true);
    expect(within(item(rain.uri) as HTMLElement).getByRole('button', { name: 'Play Rain' })).toBeTruthy();
    now((moods as { items: LibraryNode[] }).items[0]!.uri, false);
    expect(item(moods.uri).classList.contains('holds')).toBe(true);
    expect(item(rain.uri).classList.contains('playing')).toBe(false);
  });

  it('a search with nothing to show says so', async () => {
    beginGrid('Recents, Default list view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    await fireEvent.input(document.querySelector('input.x-filterBox-filterInput')!, { target: { value: 'zzz' } });
    await vi.waitFor(() => expect(screen.getByText('No playlist called “zzz”')).toBeTruthy());
  });

  it("in every view Spotify's picker offers, nibify's list takes Spotify's list's place under its search, laid out as chosen (Report 7)", async () => {
    beginGrid('Recents, Default grid view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    expect(document.querySelector('.main-yourLibraryX-rootListHeader')!.nextElementSibling?.classList.contains('nib-library-view-host')).toBe(true);
    expect(shown('.spotify-list')).toBe(false);
    expect(document.querySelector('.lib')!.classList.contains('grid')).toBe(true);
    for (const label of ['Recents, Default list view', 'Recents, Compact list view']) {
      pick(label);
      vi.advanceTimersByTime(60);
      flushSync();
      expect(document.querySelector('.lib')!.classList.contains('list')).toBe(true);
      expect(tiles()).toHaveLength(3);
      expect(shown('.spotify-list')).toBe(false);
    }
    // (a compact list: names, no covers, and no "Playlist · owner" crowding the name (the owner's ask); a folder keeps its count)
    expect(grid()!.querySelector('.cover')).toBeNull();
    expect(grid()!.querySelector('.name')?.textContent).toBe('Rain');
    expect(grid()!.querySelector('li .sub')).not.toBeNull();
    expect([...grid()!.querySelectorAll('.sub')].map((s) => s.textContent)).not.toContainEqual(expect.stringMatching(/^Playlist/));
    pick('Recents, Default list view');
    vi.advanceTimersByTime(60);
    flushSync();
    expect(grid()!.querySelector('.sub')?.textContent).toMatch(/^Playlist · /);
  });

  it('folders open in list view too, and Back goes up again', async () => {
    beginGrid('Recents, Default list view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    await fireEvent.click(within(grid()!).getByRole('button', { name: 'Moods' }));
    expect(tiles()).toEqual(['Sunny', 'Breeze']);
    await fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(tiles()).toEqual(['Rain', 'Moods', 'Dust']);
  });

  it('a long library draws its first rows at once and the rest right after; Back returns to where you were, on the folder', async () => {
    pick('Recents, Default list view');
    setLibrary(true);
    const many: LibraryNode[] = Array.from({ length: 300 }, (_, i) => ({ kind: 'playlist', uri: `spotify:playlist:m${i}`, name: `List ${i}`, pinned: false, owner: 'Me', imageUrl: null }));
    many[200] = { kind: 'folder', uri: 'spotify:user:me:folder:deep', name: 'Deep', pinned: false, items: [{ kind: 'playlist', uri: 'spotify:playlist:in', name: 'Inside', pinned: false, owner: 'Me', imageUrl: null }] };
    stop = startLibrary(createFakeSpotify({ library: many }), { everyMs: 50 });
    flushSync();
    // (waitFor moves the clock on, so more may be there already: a few of them, not all)
    await vi.waitFor(() => expect(grid()?.children.length).toBeGreaterThan(0), { interval: 1 });
    expect(grid()!.children.length).toBeLessThan(300);
    vi.advanceTimersByTime(400);
    flushSync();
    await vi.waitFor(() => expect(tiles()).toHaveLength(300));

    const box = document.querySelector<HTMLElement>('.nib-library-view-host')!.parentElement!;
    box.style.overflowY = 'auto';
    Object.defineProperty(box, 'clientHeight', { value: 500, configurable: true });
    Object.defineProperty(grid()!, 'scrollHeight', { value: 15000, configurable: true });
    box.scrollTop = 9800;
    const deep = within(grid()!).getByRole('button', { name: 'Deep' });
    deep.focus();
    await fireEvent.click(deep);
    await vi.waitFor(() => expect(box.scrollTop).toBe(0));
    expect(tiles()).toEqual(['Inside']);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Back');
    await fireEvent.click(document.activeElement!);
    await vi.waitFor(() => expect(box.scrollTop).toBe(9800));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Deep');
  });

  it("collapsed (Spotify's own state), covers only, in whichever view", async () => {
    beginGrid('Recents, Compact list view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    document.querySelector('.main-yourLibraryX-header')!.classList.add('main-yourLibraryX-headerIsCollapsed');
    // (collapsed, Spotify draws no picker: the view chosen stays)
    document.querySelector('button.view')!.remove();
    vi.advanceTimersByTime(60);
    flushSync();
    expect(grid()!.querySelectorAll('.cover')).toHaveLength(3);
    expect(grid()!.querySelector('.name')).toBeNull();
    // (nibify's head over it too, marked: no :has on Spotify's library)
    expect(document.querySelector('.nib-library-head-host')!.classList.contains('nib-library-shut')).toBe(true);
  });

  it("collapsed, Your Library, Create and Back sit close, centred, and wear the head's icon chips (the owner's ask)", async () => {
    beginGrid('Recents, Compact list view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    const collapsed = rules.filter((r) => r.sel.includes('main-yourLibraryX-headerIsCollapsed'));
    const content = collapsed.find((r) => /headerContent/.test(r.sel) && /flex-direction:\s*column/.test(r.body))!;
    expect(content.body).toMatch(/align-items:\s*center/);
    expect(content.body).toMatch(/gap:\s*4px/);
    expect(content.body).toMatch(/padding:\s*4px 0/);
    // (the same chip as Albums' and Artists' icons: 28px, a 6px corner, glass2, muted ink)
    const chip = collapsed.find((r) => r.sel.includes("Open Your Library") && r.sel.includes("'Create'"))!;
    for (const want of [/width:\s*28px/, /height:\s*28px/, /border-radius:\s*6px/, /background:\s*var\(--nib-glass2\)/, /color:\s*var\(--nib-muted\)/, /border:\s*0/]) expect(chip.body).toMatch(want);
    // (Report 8: Spotify's icon lay at the chip's left, and its second, hover icon came over it)
    const icon = collapsed.find((r) => r.sel.includes('Open Your Library') && /> span:first-of-type/.test(r.sel))!;
    // (Report 8 again: margin didn't do it, Spotify lays the button out in columns; pinned to the middle)
    expect(icon.body).toMatch(/position:\s*absolute/);
    expect(icon.body).toMatch(/left:\s*50%/);
    expect(icon.body).toMatch(/top:\s*50%/);
    expect(icon.body).toMatch(/translate:\s*-50% -50%/);
    expect(chip.body).toMatch(/position:\s*relative/);
    const swap = collapsed.find((r) => r.sel.includes('Open Your Library') && /> span:not\(:first-of-type\)/.test(r.sel))!;
    expect(swap.body).toMatch(/display:\s*none/);
    await fireEvent.click(within(grid()!).getByRole('button', { name: 'Moods' }));
    document.querySelector('.main-yourLibraryX-header')!.classList.add('main-yourLibraryX-headerIsCollapsed');
    document.querySelector('button.view')!.remove();
    vi.advanceTimersByTime(60);
    flushSync();
    expect(document.querySelector('.lib.collapsed .back')).toBeTruthy();
  });

  it("the grid's tiles are the 2D view's own: its markup, its tilt and playing mark (cards.ts), its look (nibify.css) (the owner's ask)", async () => {
    beginGrid('Recents, Default grid view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    expect(grid()!.classList.contains('acc-tiles')).toBe(true);
    const rain = grid()!.querySelector<HTMLElement>('li.acc-tile[data-uri="spotify:playlist:rain"]')!;
    expect(rain.querySelector('.acc-tile-img img')?.getAttribute('src')).toBe('https://i.scdn.co/image/rain');
    expect(rain.querySelector('.acc-tile-name')?.textContent).toBe('Rain');
    expect(rain.querySelector('.acc-tile-play')).toBeTruthy();
    // (the 2D view's dressing reaches it: tilted as its own are, the playing one marked)
    const stopCards = dressCards({ playing: () => ['spotify:playlist:rain'] });
    expect(rain.style.getPropertyValue('--nib-tilt')).toBe(`${tiltFor('spotify:playlist:rain')}deg`);
    expect(rain.classList.contains('nib-playing')).toBe(true);
    stopCards();
    // (one set of rules for both: the 2D view's tilt, lift, playing ring and names on hover reach the library's grid)
    const both = (r: { sel: string }) => r.sel.includes('.acc-page') && r.sel.includes('.nib-library-view-host');
    expect(rules.some((r) => both(r) && /--nib-lean: calc\(var\(--nib-tilt/.test(r.body))).toBe(true);
    expect(rules.some((r) => both(r) && r.sel.includes('.nib-playing') && /box-shadow/.test(r.body))).toBe(true);
    expect(rules.some((r) => both(r) && r.sel.includes(".nib-names-over") && r.sel.includes('.acc-tile-name'))).toBe(true);
    // (but not the 2D view's covers to a row: the library is narrow)
    expect(rules.some((r) => r.sel.includes('data-nib-per-row') && r.sel.includes('.nib-library-view-host'))).toBe(false);
  });

  it('a playlist opens its page; a folder opens in the grid, and Back goes up again', async () => {
    const spotify = beginGrid();
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    await fireEvent.click(within(grid()!).getByRole('button', { name: 'Rain' }));
    expect(spotify.location()).toBe('/playlist/rain');
    await fireEvent.click(within(grid()!).getByRole('button', { name: 'Moods' }));
    expect(tiles()).toEqual(['Sunny', 'Breeze']);
    expect(screen.getByRole('heading', { name: 'Moods' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(tiles()).toEqual(['Rain', 'Moods', 'Dust']);
  });

  it("a folder's tile shows the covers inside it; compact, the tiles show covers only", async () => {
    beginGrid('Recents, Compact grid view');
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    const moods = within(grid()!).getByRole('button', { name: 'Moods' });
    expect([...moods.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['https://i.scdn.co/image/sunny']);
    expect(grid()!.querySelector('.name')).toBeNull();
    pick('Recents, Grid view');
    vi.advanceTimersByTime(60);
    flushSync();
    expect(grid()!.querySelector('.name')?.textContent).toBe('Rain');
  });

  // drag and drop onto nibify's rows and tiles (the owner's ask): songs and albums from Spotify's pages or nibify's own
  const drag = (data: Record<string, string>) => ({ types: Object.keys(data), getData: (t: string) => data[t] ?? '', dropEffect: 'none' });
  const song = (id: string) => ({ uri: `spotify:track:${id}`, name: id, artists: [], album: { uri: 'spotify:album:al', name: 'Al' }, durationMs: 1000, coverUrl: null });
  const dropping = (extra: Parameters<typeof createFakeSpotify>[0] = {}) => {
    pick('Recents, Default list view');
    setLibrary(true);
    const spotify = createFakeSpotify({ library: GRID_TREE, playlists: [{ uri: 'spotify:playlist:rain', name: 'Rain', songs: [song('old')] }], ...extra });
    stop = startLibrary(spotify, { everyMs: 50 });
    flushSync();
    return spotify;
  };
  const row = (name: string) => within(grid()!).getByRole('button', { name }).closest('li')!;
  const inRain = async (spotify: ReturnType<typeof createFakeSpotify>) => (await spotify.playlist('spotify:playlist:rain')).songs.map((t) => t.uri);

  it("songs dragged from Spotify's pages onto a playlist's row are added to it, each once, and it says so", async () => {
    const spotify = dropping();
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    const over = new Event('dragover', { bubbles: true, cancelable: true });
    Object.assign(over, { dataTransfer: drag({ 'text/x-spotify-tracks': '' }) });
    row('Rain').dispatchEvent(over);
    flushSync();
    expect(over.defaultPrevented).toBe(true);
    expect(row('Rain').classList.contains('drop')).toBe(true);
    await fireEvent.drop(row('Rain'), { dataTransfer: drag({ 'text/x-spotify-tracks': 'spotify:track:a,spotify:track:old,spotify:track:b' }) });
    await vi.waitFor(async () => expect(await inRain(spotify)).toEqual(['spotify:track:old', 'spotify:track:a', 'spotify:track:b']));
    expect(row('Rain').classList.contains('drop')).toBe(false);
    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toBe('Added 2 songs to RainUndo'));
  });

  it("an album dropped on a playlist adds its songs, disc by disc, in order", async () => {
    const album = { uri: 'spotify:album:two', name: 'Two', artists: [], coverUrl: null, songs: [{ ...song('b1'), disc: 2, n: 1 }, { ...song('a2'), disc: 1, n: 2 }, { ...song('a1'), disc: 1, n: 1 }] };
    const spotify = dropping({ albums: [album] });
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    await fireEvent.drop(row('Rain'), { dataTransfer: drag({ 'text/uri-list': 'https://open.spotify.com/album/two' }) });
    await vi.waitFor(async () => expect(await inRain(spotify)).toEqual(['spotify:track:old', 'spotify:track:a1', 'spotify:track:a2', 'spotify:track:b1']));
  });

  it('says so when every song is there already, or when Spotify refuses', async () => {
    const spotify = dropping();
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    await fireEvent.drop(row('Rain'), { dataTransfer: drag({ 'text/plain': 'spotify:track:old' }) });
    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toBe('Already in Rain'));
    vi.spyOn(spotify, 'addToPlaylist').mockRejectedValue(new Error('not yours'));
    await fireEvent.drop(row('Rain'), { dataTransfer: drag({ 'text/plain': 'spotify:track:new' }) });
    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toBe("Couldn't add to Rain"));
  });

  it('a folder, files and plain words take no drop', async () => {
    dropping();
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    for (const [where, data] of [['Moods', { 'text/x-spotify-tracks': '' }], ['Rain', { Files: '' }]] as const) {
      const over = new Event('dragover', { bubbles: true, cancelable: true });
      Object.assign(over, { dataTransfer: drag(data) });
      row(where).dispatchEvent(over);
      expect(over.defaultPrevented).toBe(false);
    }
  });

  // Spotify's own right-click menu and drag on nibify's rows (the owner's ask: "use Spotify's built-in")
  it("right-click on a row opens Spotify's own menu for it, where the pointer is", async () => {
    const spotify = dropping();
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    const menu = vi.spyOn(spotify, 'libraryMenu');
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 300 });
    within(grid()!).getByRole('button', { name: 'Moods' }).dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(menu).toHaveBeenCalledWith({ uri: 'spotify:user:me:folder:1', kind: 'folder', name: 'Moods' }, { x: 40, y: 300 });
  });

  it("a row dragged out is filled as Spotify's own are, so its queue, pages and folders take it", async () => {
    const spotify = dropping();
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    const filled = vi.spyOn(spotify, 'dragLibraryItem');
    expect(row('Rain').getAttribute('draggable')).toBe('true');
    await fireEvent.dragStart(row('Rain'), { dataTransfer: drag({}) });
    expect(filled).toHaveBeenCalledWith(expect.anything(), 'spotify:playlist:rain', 'Rain');
  });

  it('a playlist dragged onto a folder moves into it; not onto a playlist, nor a folder into itself', async () => {
    const spotify = dropping();
    await vi.waitFor(() => expect(tiles()).toHaveLength(3));
    const moved = vi.spyOn(spotify, 'moveToFolder');
    const overOn = (name: string) => {
      const over = new Event('dragover', { bubbles: true, cancelable: true });
      Object.assign(over, { dataTransfer: drag({ 'text/uri-list': '' }) });
      row(name).dispatchEvent(over);
      flushSync();
      return over.defaultPrevented;
    };
    await fireEvent.dragStart(row('Moods'), { dataTransfer: drag({}) });
    expect(overOn('Moods')).toBe(false);
    await fireEvent.dragEnd(row('Moods'));
    await fireEvent.dragStart(row('Rain'), { dataTransfer: drag({}) });
    expect(overOn('Dust')).toBe(false);
    expect(overOn('Moods')).toBe(true);
    expect(row('Moods').classList.contains('drop')).toBe(true);
    await fireEvent.drop(row('Moods'), { dataTransfer: drag({ 'text/uri-list': '' }) });
    expect(moved).toHaveBeenCalledWith('spotify:playlist:rain', 'spotify:user:me:folder:1');
    await vi.waitFor(() => expect(tiles()).toEqual(['Moods', 'Dust']));
    expect(screen.getByRole('status').textContent).toBe('Moved Rain to MoodsUndo');
  });

  it("follows Spotify's sort where it can (Alphabetical), and its search looks through every folder", async () => {
    beginGrid('Alphabetical, Grid view');
    await vi.waitFor(() => expect(tiles()).toEqual(['Dust', 'Moods', 'Rain']));
    await fireEvent.input(Object.assign(document.querySelector<HTMLInputElement>('.x-filterBox-filterInput')!, { value: 'sun' }));
    expect(tiles()).toEqual(['Sunny']);
  });

  it('with Folders off, every playlist, by name, in grid view as in list view', async () => {
    setFolders(false);
    beginGrid();
    await vi.waitFor(() => expect(tiles()).toEqual(['Breeze', 'Dust', 'Rain', 'Sunny']));
  });
});

describe("Spotify's library, searched and flat", () => {
  let stop = () => {};
  let style: HTMLStyleElement;
  const TREE: LibraryNode[] = [pl('Zed'), { kind: 'folder', uri: 'spotify:user:me:folder:2', name: '📁 03. Div 📦', pinned: false, items: [pl('Apple'), pl('Mid', true)] }, pl('banana')];
  beforeEach(() => {
    style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    document.body.className = 'nibify';
    document.body.innerHTML = `<div class="Root__nav-bar" id="Desktop_LeftSidebar_Id"><div class="main-yourLibraryX-libraryItemContainer"><div class="main-yourLibraryX-libraryRootlist">
      <div class="main-yourLibraryX-rootListHeader"><div class="x-filterBox-filterInputContainer"><input class="x-filterBox-filterInput"></div></div>
      <div class="spotify-list"><ul aria-label="Your Library"><li>a playlist</li></ul></div>
    </div></div></div>`;
  });
  afterEach(() => {
    stop();
    stop = () => {};
    setLibrary(false);
    setFolders(true);
    style.remove();
    document.body.className = '';
  });
  const begin = () => {
    setLibrary(true);
    const spotify = createFakeSpotify({ library: TREE });
    stop = startLibrary(spotify, { everyMs: 50 });
    flushSync();
    return spotify;
  };
  const shown = (sel: string) => getComputedStyle(document.querySelector(sel)!).display !== 'none';
  const type = (text: string) => fireEvent.input(Object.assign(document.querySelector<HTMLInputElement>('.x-filterBox-filterInput')!, { value: text }));
  const flat = () => screen.queryByRole('list', { name: 'Playlists' });
  const names = () => [...flat()!.querySelectorAll('button.open')].map((b) => b.getAttribute('aria-label'));

  it("searching with Folders on looks through every folder, in nibify's list", async () => {
    begin();
    await type('apple');
    await waitFor(() => expect(names()).toEqual(['Apple']));
    expect(shown('.spotify-list')).toBe(false);
  });

  it("a playlist page's own search box, of the same name, leaves the library as it is", async () => {
    begin();
    await waitFor(() => expect(names()).toHaveLength(3));
    const other = Object.assign(document.createElement('input'), { className: 'x-filterBox-filterInput', value: 'apple' });
    document.body.append(other);
    await fireEvent.input(other);
    expect(names()).toHaveLength(3);
  });

  it('by the keyboard: down from the search box to the first row, into a folder and back out to it', async () => {
    begin();
    await waitFor(() => expect(names()).toHaveLength(3));
    await fireEvent.keyDown(document.querySelector('.x-filterBox-filterInput')!, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe(names()[0]);
    const folder = document.querySelector<HTMLElement>('[data-uri="spotify:user:me:folder:2"] .open')!;
    folder.focus();
    await fireEvent.keyDown(folder, { key: 'ArrowRight' });
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('Back'));
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe(names()[0]);
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    await waitFor(() => expect(document.activeElement?.closest('li')?.dataset.uri).toBe('spotify:user:me:folder:2'));
  });

  it("Spotify's own Liked Songs and Your Episodes leave its list, in grid or list view, found by address or play button", () => {
    document.querySelector('.spotify-list ul')!.innerHTML = `
      <li class="liked-grid"><div aria-labelledby="card-title-spotify:collection:tracks-0"></div></li>
      <li class="liked-list"><div role="row"><p id="listrow-title-spotify:collection:tracks">Liked Songs</p></div></li>
      <li class="liked-play"><button aria-label="Play Liked Songs"></button></li>
      <li class="episodes-grid"><div aria-labelledby="card-title-spotify:collection:your-episodes-0"></div></li>
      <li class="episodes-play"><button aria-label="Play Your Episodes"></button></li>
      <li class="liked-pic"><div><img src="https://misc.scdn.co/liked-songs/liked-songs-300.jpg"></div></li>
      <li class="other"><div aria-labelledby="card-title-spotify:playlist:abc-1"></div></li>`;
    begin();
    for (const c of ['.liked-play', '.episodes-grid', '.episodes-play', '.liked-pic']) expect(shown(c)).toBe(false);
    expect(shown('.liked-grid')).toBe(false);
    expect(shown('.liked-list')).toBe(false);
    expect(shown('.other')).toBe(true);
  });

  it("with Folders off, nibify's flat list sits under Spotify's search, in place of its list: by name, pinned first", async () => {
    const spotify = begin();
    setFolders(false);
    flushSync();
    await waitFor(() => expect(names()).toEqual(['Mid', 'Apple', 'banana', 'Zed']));
    expect(document.querySelector('.main-yourLibraryX-rootListHeader')!.nextElementSibling?.classList.contains('nib-library-view-host')).toBe(true);
    expect(shown('.spotify-list')).toBe(false);
    await fireEvent.click(within(flat()!).getByRole('button', { name: 'Apple' }));
    expect(spotify.location()).toBe('/playlist/apple');
  });

  it("with Folders off, Spotify's own search looks through the flat list", async () => {
    begin();
    setFolders(false);
    flushSync();
    await waitFor(() => expect(names()).toHaveLength(4));
    await type('an');
    await waitFor(() => expect(names()).toEqual(['banana']));
    await type('');
    await waitFor(() => expect(names()).toHaveLength(4));
  });

  it("Spotify's search is a bar from the start, its magnifier inside it, not a button pressed first (the owner's ask)", () => {
    const own = rules.filter((r) => r.sel.includes('body.nibify.nib-library.nib-library-own'));
    const box = own.find((r) => r.sel.endsWith('.x-filterBox-filterInputContainer:not(#nibify-none)'))!;
    expect(box.body).toMatch(/position:\s*relative/);
    const bar = own.find((r) => r.sel.includes('input.x-filterBox-filterInput') && /width:\s*100%/.test(r.body))!;
    for (const want of [/opacity:\s*1/, /visibility:\s*visible/, /padding-left:\s*32px/]) expect(bar.body).toMatch(want);
    const glass = own.find((r) => r.sel.includes('.x-filterBox-expandButton') && /pointer-events:\s*none/.test(r.body))!;
    for (const want of [/position:\s*absolute/, /background:\s*none/, /border:\s*0/]) expect(glass.body).toMatch(want);
    // (the window resized: the bar gives way, never pushes the picker out; the owner's ask)
    expect(box.body).toMatch(/min-width:\s*0/);
    expect(bar.body).toMatch(/box-sizing:\s*border-box/);
    expect(bar.body).toMatch(/min-width:\s*0/);
    expect(own.some((r) => r.sel.includes('.main-yourLibraryX-rootListHeader > * > button:not(.x-filterBox-expandButton)') && /flex:\s*none/.test(r.body))).toBe(true);
    // (what holds the box grows too, so the bar fills the row up to the sort and view picker)
    expect(own.some((r) => r.sel.includes(':has(> .x-filterBox-filterInputContainer)') && /flex:\s*1/.test(r.body))).toBe(true);
  });

  it("Spotify's search box, sort and view picker and Create wear the room's colours", () => {
    const rule = rules.find((r) => r.sel.includes('input.x-filterBox-filterInput') && r.sel.includes('body.nibify.nib-library'));
    expect(rule?.body).toMatch(/var\(--nib-/);
    const create = rules.find((r) => r.sel.includes('main-yourLibraryX-header') && r.sel.includes('button') && /background/.test(r.body));
    expect(create?.body).toMatch(/var\(--nib-/);
  });
});

describe("Spotify's own library, opened over the page", () => {
  it('marks the window while it lies over it, and not beside it', async () => {
    const { setHome } = await import('../src/lib/settings.svelte');
    document.body.innerHTML = '<nav class="Root__nav-bar"></nav><div class="Root__main-view"></div>';
    const at = (left: number, right: number) => () => ({ left, right, top: 0, bottom: 900, width: right - left, height: 900, x: left, y: 0, toJSON() {} }) as DOMRect;
    const nav = document.querySelector('.Root__nav-bar')!;
    document.querySelector('.Root__main-view')!.getBoundingClientRect = at(436, 2118);
    nav.getBoundingClientRect = at(8, 428);
    setHome('spotify');
    const stop = startLibrary(createFakeSpotify(), { everyMs: 20 });
    flushSync();
    const wide = () => document.body.classList.contains('nib-library-wide');
    expect(wide()).toBe(false);
    nav.getBoundingClientRect = at(8, 2118);
    await vi.waitFor(() => expect(wide()).toBe(true));
    nav.getBoundingClientRect = at(8, 428);
    await vi.waitFor(() => expect(wide()).toBe(false));
    nav.getBoundingClientRect = at(8, 2118);
    await vi.waitFor(() => expect(wide()).toBe(true));
    stop();
    expect(wide()).toBe(false);
    setHome('nibify');
  });
});
