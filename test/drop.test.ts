// #9: clicking an album card in the 2D view opens an iTunes-style drop-down under that card's row.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { columnsOf, dropRow, fitDrop, startDrops } from '../src/twod/drop';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import type { Album } from '../src/spotify/adapter';
import { setPlaysSource } from '../src/lib/plays';

describe('fitting the drop-down in a small window', () => {
  const view = { top: 0, height: 600 };
  it('leaves the page alone when it already fits', () => {
    expect(fitDrop({ top: 100, height: 300 }, view).scroll).toBe(0);
  });
  it('scrolls just far enough to show all of it', () => {
    expect(fitDrop({ top: 400, height: 300 }, view)).toEqual({ scroll: 116, maxHeight: 568 });
  });
  it('a tall one takes the whole view, its top just under the top, and scrolls inside', () => {
    expect(fitDrop({ top: 500, height: 2000 }, view)).toEqual({ scroll: 484, maxHeight: 568 });
  });
  it('never gets too short to use, even in a tiny window', () => {
    expect(fitDrop({ top: 50, height: 900 }, { top: 0, height: 200 }).maxHeight).toBe(240);
  });
});

describe('where the drop-down goes', () => {
  it.each([
    // [card index, columns, the grid row it takes (1-based): the one under the card's]
    [0, 4, 2],
    [3, 4, 2],
    [4, 4, 3],
    [9, 4, 4],
    [9, 2, 6],
    [9, 7, 3],
    [0, 1, 2],
    [5, 1, 7],
  ])('card %i of %i columns: row %i', (index, columns, row) => {
    expect(dropRow(index, columns)).toBe(row);
  });

  it("counts the grid's columns as the browser lays them out", () => {
    const g = document.createElement('div');
    g.style.gridTemplateColumns = '164px 164px 164px';
    document.body.appendChild(g);
    expect(columnsOf(g)).toBe(3);
    g.style.gridTemplateColumns = 'repeat(2, minmax(10px, 1fr)) 30px';
    expect(columnsOf(g)).toBe(3);
    g.remove();
  });
});

const song = (name: string, n: number, disc = 1) => ({ ...fakeTrack(name, 'spotify:album:double'), n, disc });
const DOUBLE: Album = {
  uri: 'spotify:album:double',
  name: 'Double Album',
  artists: [{ name: 'The Fakes', uri: 'spotify:artist:fakes' }],
  coverUrl: null,
  songs: [song('One', 1), song('Two', 2), song('Three', 1, 2), song('Four', 2, 2)],
};

function page(cols = 3) {
  const g = document.createElement('div');
  g.className = 'acc-grid';
  g.style.gridTemplateColumns = Array(cols).fill('100px').join(' ');
  for (const uri of ['spotify:album:a', 'spotify:album:b', 'spotify:album:c', 'spotify:album:double', 'spotify:playlist:p']) {
    const c = document.createElement('div');
    c.className = 'acc-card';
    c.dataset.uri = uri;
    c.tabIndex = 0; // (as compact's Card, #8)
    c.innerHTML = '<div class="acc-cover"><button class="acc-play">▶</button></div>';
    g.appendChild(c);
  }
  document.body.appendChild(g);
  return g;
}
const card = (uri: string) => document.querySelector<HTMLElement>(`[data-uri="${uri}"]`)!;
const drop = () => document.querySelector<HTMLElement>('.nib-drop');

describe('the drop-down', () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    document.body.innerHTML = '';
  });

  function begin() {
    const spotify = createFakeSpotify({ albums: [DOUBLE] });
    stop = startDrops(spotify);
    return spotify;
  }

  it("opens under the clicked album's row, instead of the album page, with its songs by disc", async () => {
    page(3);
    const spotify = begin();
    await fireEvent.click(card('spotify:album:double'));
    expect(spotify.location()).not.toContain('album');
    expect(drop()!.style.gridRow).toBe('3');
    await screen.findByText('Disc 2');
    expect(screen.getByText('Disc 1')).toBeTruthy();
    expect(screen.getByText('Four')).toBeTruthy();
  });

  it('leaves ▶ and modified clicks alone', async () => {
    page();
    begin();
    await fireEvent.click(card('spotify:album:a').querySelector('.acc-play')!);
    await fireEvent.click(card('spotify:album:b'), { ctrlKey: true });
    expect(drop()).toBeNull();
  });

  it("opens a playlist's songs too, each with its artist, and plays from one", async () => {
    page();
    const spotify = createFakeSpotify({ albums: [DOUBLE], playlists: [{ uri: 'spotify:playlist:p', name: 'Road Trip', songs: [fakeTrack('Highway'), { ...fakeTrack('Coast'), artists: [{ name: 'Sea Band', uri: 'spotify:artist:sea' }] }] }] });
    stop = startDrops(spotify);
    await fireEvent.click(card('spotify:playlist:p'));
    expect(spotify.location()).not.toContain('playlist');
    await screen.findByText('Road Trip');
    expect(screen.getByText('Sea Band')).toBeTruthy();
    expect(screen.queryByText('Disc 1')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: /Coast/ }));
    expect(spotify.nowPlaying().track?.name).toBe('Coast');
    expect(spotify.nowPlaying().contextUri).toBe('spotify:playlist:p');
    expect(screen.getByRole('button', { name: 'Play playlist' })).toBeTruthy();
  });

  it("lays a playlist out as Spotify does: #, Title with its artists, Album, Date added, and the length", async () => {
    page();
    const day = 86_400_000;
    const spotify = createFakeSpotify({
      playlists: [
        {
          uri: 'spotify:playlist:p',
          name: 'Road Trip',
          songs: [
            { ...fakeTrack('Highway', 'spotify:album:hw'), album: { name: 'Long Roads', uri: 'spotify:album:hw' }, addedAt: Date.now() - 3 * day },
            { ...fakeTrack('Coast'), artists: [{ name: 'Sea Band', uri: 'spotify:artist:sea' }, { name: 'Gull', uri: 'spotify:artist:gull' }], addedAt: Date.UTC(2024, 2, 4, 12) },
          ],
        },
      ],
    });
    stop = startDrops(spotify);
    await fireEvent.click(card('spotify:playlist:p'));
    await screen.findByText('Highway');
    const heads = [...document.querySelectorAll('.nib-drop [role="columnheader"]')].map((h) => h.getAttribute('aria-label') ?? h.textContent?.trim());
    expect(heads).toEqual(['#', 'Title', 'Album', 'Date added', 'Duration']);
    const coast = screen.getByRole('button', { name: /Coast/ });
    expect(coast.querySelector('.alb')!.textContent).toBe('Fake Album');
    expect(coast.querySelector('.t')!.textContent).toContain('Sea Band, Gull');
    expect(coast.querySelector('.when')!.textContent).toBe('Mar 4, 2024');
    expect(screen.getByRole('button', { name: /Highway/ }).querySelector('.when')!.textContent).toBe('3 days ago');
    expect(document.querySelector('.nib-drop .songs')!.classList.contains('table')).toBe(true);
  });

  it('counts your plays of each song (skips left out), and counts again after a new play', async () => {
    page();
    const log = [{ u: 'spotify:track:highway' }, { u: 'spotify:track:highway' }, { u: 'spotify:track:highway', s: true }, { u: 'spotify:track:coast' }];
    setPlaysSource(async () => log);
    stop = startDrops(createFakeSpotify({ playlists: [{ uri: 'spotify:playlist:p', name: 'Road Trip', songs: [fakeTrack('Highway'), fakeTrack('Coast'), fakeTrack('Never')] }] }));
    await fireEvent.click(card('spotify:playlist:p'));
    await waitFor(() => expect(document.querySelector('.nib-drop [role="columnheader"].pl')?.textContent).toBe('Plays'));
    const plays = (name: string) => screen.getByRole('button', { name: new RegExp(name) }).querySelector('.pl')!.textContent;
    expect([plays('Highway'), plays('Coast'), plays('Never')]).toEqual(['2', '1', '']);
    log.push({ u: 'spotify:track:never' });
    window.dispatchEvent(new CustomEvent('accueil:stats', { detail: [] }));
    await waitFor(() => expect(plays('Never')).toBe('1'));
    setPlaysSource(async () => []);
  });

  it('leaves Date added out when Spotify gives no dates', async () => {
    page();
    stop = startDrops(createFakeSpotify({ playlists: [{ uri: 'spotify:playlist:p', name: 'Road Trip', songs: [fakeTrack('Highway')] }] }));
    await fireEvent.click(card('spotify:playlist:p'));
    await screen.findByText('Highway');
    expect([...document.querySelectorAll('.nib-drop [role="columnheader"]')].map((h) => h.getAttribute('aria-label') ?? h.textContent?.trim())).toEqual(['#', 'Title', 'Album', 'Duration']);
  });

  describe("like Spotify's lists", () => {
    const ROAD = {
      uri: 'spotify:playlist:p',
      name: 'Road Trip',
      songs: [{ ...fakeTrack('Coast', 'spotify:album:sea'), album: { name: 'Seaside', uri: 'spotify:album:sea' }, artists: [{ name: 'Sea Band', uri: 'spotify:artist:sea' }, { name: 'Gull', uri: 'spotify:artist:gull' }] }],
    };
    async function openRoad() {
      page();
      const spotify = createFakeSpotify({ playlists: [ROAD] });
      stop = startDrops(spotify);
      await fireEvent.click(card('spotify:playlist:p'));
      await screen.findByText('Coast');
      return spotify;
    }
    const host = () => {
      const h = document.createElement('span');
      h.setAttribute('data-nib-menu-host', '');
      document.body.appendChild(h);
      const asked: { uri: string; x: number; y: number }[] = [];
      const listen = (e: Event) => asked.push((e as CustomEvent).detail);
      window.addEventListener('nibify:menu', listen);
      return { asked, done: () => (window.removeEventListener('nibify:menu', listen), h.remove()) };
    };

    it("artists, the album and the song's name open their pages, without playing", async () => {
      const spotify = await openRoad();
      await fireEvent.click(screen.getByRole('link', { name: 'Gull' }));
      expect(spotify.location()).toBe('/artist/gull');
      await fireEvent.click(card('spotify:playlist:p'));
      await fireEvent.click(await screen.findByRole('link', { name: 'Seaside' }));
      expect(spotify.location()).toBe('/album/sea');
      await fireEvent.click(card('spotify:playlist:p'));
      await fireEvent.click(await screen.findByRole('link', { name: 'Coast' }));
      expect(spotify.location()).toBe('/track/coast');
      expect(spotify.nowPlaying().track).toBeNull();
    });

    it("right-click on a song opens Spotify's own menu for it; on the header, the playlist's", async () => {
      await openRoad();
      const { asked, done } = host();
      const row = screen.getByRole('button', { name: /Coast/ });
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 50 });
      row.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
      expect(asked).toEqual([{ uri: 'spotify:track:coast', x: 40, y: 50 }]);
      await fireEvent.contextMenu(screen.getByRole('heading', { name: 'Road Trip' }));
      expect(asked.at(-1)!.uri).toBe('spotify:playlist:p');
      await fireEvent.contextMenu(screen.getByRole('link', { name: 'Gull' }));
      expect(asked.at(-1)!.uri).toBe('spotify:artist:gull');
      done();
    });

    it("leaves the right-click alone where nothing can show Spotify's menu", async () => {
      await openRoad();
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      screen.getByRole('button', { name: /Coast/ }).dispatchEvent(e);
      expect(e.defaultPrevented).toBe(false);
    });

    it("an album's artist opens their page too", async () => {
      page();
      const spotify = createFakeSpotify({ albums: [DOUBLE] });
      stop = startDrops(spotify);
      await fireEvent.click(card('spotify:album:double'));
      await fireEvent.click(await screen.findByRole('link', { name: 'The Fakes' }));
      expect(spotify.location()).toBe('/artist/fakes');
    });
  });

  it("opens from a playlist tile too (the My playlists tab's own covers)", async () => {
    document.body.innerHTML = `<div class="acc-tiles" style="grid-template-columns: 100px 100px">
      <div class="acc-tile" data-uri="spotify:playlist:p" tabindex="0" title="Road Trip — Ben · 3 plays"><div class="acc-tile-img"><img src="pic:p"><button class="acc-tile-play">▶</button></div><div class="acc-tile-name">Road Trip</div></div>
      <div class="acc-tile" data-uri="spotify:playlist:q" tabindex="0"><div class="acc-tile-img"></div><div class="acc-tile-name">Other</div></div>
    </div>`;
    const spotify = createFakeSpotify({ playlists: [{ uri: 'spotify:playlist:p', name: '', songs: [fakeTrack('Highway')] }] });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector<HTMLElement>('.acc-tile-play')!);
    expect(drop()).toBeNull(); // (▶ still just plays)
    await fireEvent.click(document.querySelector<HTMLElement>('[data-uri="spotify:playlist:p"]')!);
    expect(spotify.location()).not.toContain('playlist');
    expect(drop()!.style.gridRow).toBe('2');
    await screen.findByText('Highway');
    expect(screen.getByRole('heading', { name: 'Road Trip' })).toBeTruthy(); // the tile's own name, not its tooltip
  });

  it('shows all of a 500-song playlist, row by row so it scrolls in order', async () => {
    page();
    const songs = Array.from({ length: 500 }, (_, i) => fakeTrack(`Song ${i + 1}`));
    stop = startDrops(createFakeSpotify({ playlists: [{ uri: 'spotify:playlist:p', name: 'Long', songs }] }));
    await fireEvent.click(card('spotify:playlist:p'));
    await screen.findByText('Song 500');
    expect(document.querySelectorAll('.nib-drop .song')).toHaveLength(500);
    expect(document.querySelector('.nib-drop .songs')!.classList.contains('long')).toBe(true);
  });

  it('is one at a time: another album swaps it, the same one closes it', async () => {
    page();
    begin();
    await fireEvent.click(card('spotify:album:a'));
    await fireEvent.click(card('spotify:album:double'));
    expect(document.querySelectorAll('.nib-drop')).toHaveLength(1);
    await screen.findByText('Disc 2');
    await fireEvent.click(card('spotify:album:double'));
    expect(drop()).toBeNull();
  });

  it('closes with Esc and with ×, and hands the focus back to the card', async () => {
    page();
    begin();
    await fireEvent.click(card('spotify:album:double'));
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(drop()).toBeNull();
    expect(document.activeElement).toBe(card('spotify:album:double'));
    await fireEvent.click(card('spotify:album:double'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(drop()).toBeNull();
  });

  it('opens from the keyboard too (Enter on a card)', async () => {
    page();
    begin();
    await fireEvent.keyDown(card('spotify:album:double'), { key: 'Enter' });
    expect(drop()).not.toBeNull();
  });

  it('plays the album, or from a song, and marks the playing song', async () => {
    page();
    const spotify = begin();
    await fireEvent.click(card('spotify:album:double'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Play album' }));
    expect(spotify.nowPlaying().track?.name).toBe('One');
    await fireEvent.click(screen.getByRole('button', { name: /Three/ }));
    expect(spotify.nowPlaying().track?.name).toBe('Three');
    expect(spotify.nowPlaying().contextUri).toBe('spotify:album:double');
    await waitFor(() => expect(screen.getByRole('button', { name: /Three/ }).getAttribute('aria-current')).toBe('true'));
  });

  it('moves to the right row when the columns change', async () => {
    const g = page(3);
    begin();
    await fireEvent.click(card('spotify:album:double'));
    g.style.gridTemplateColumns = '100px 100px';
    window.dispatchEvent(new Event('resize'));
    expect(drop()!.style.gridRow).toBe('3');
    g.style.gridTemplateColumns = '100px 100px 100px 100px';
    window.dispatchEvent(new Event('resize'));
    expect(drop()!.style.gridRow).toBe('2');
  });

  it('scrolls the page to fit it, and back to where it was when it closes', async () => {
    page();
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    const grid = document.querySelector('.acc-grid')!;
    document.body.appendChild(scroller);
    scroller.appendChild(grid);
    scroller.scrollTop = 120;
    const rect = (top: number, height: number) => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON() {} }) as DOMRect;
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this === scroller ? rect(0, 600) : this.classList.contains('nib-drop') ? rect(620 - scroller.scrollTop, 400) : rect(0, 0);
    });
    begin();
    await fireEvent.click(card('spotify:album:double'));
    await screen.findByText('Disc 2');
    await new Promise((r) => setTimeout(r, 40));
    expect(scroller.scrollTop).toBe(120 + 316);
    expect(drop()!.style.getPropertyValue('--nib-drop-max')).toBe('568px');
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(scroller.scrollTop).toBe(120);
    spy.mockRestore();
  });
});
