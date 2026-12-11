// Pulled out: the cover flies to Spotify's own page for it, into the header; a name flies into the page's title;
// Back to the 2D view flies the cover home into its slot.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { flight, flyTo, startFlightsHome } from '../src/lib/fly';
import { setAlbumOpens } from '../src/lib/settings.svelte';
import { startDrops } from '../src/twod/drop';
import { createFakeSpotify } from '../src/spotify/fake';

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;

function page() {
  document.body.className = '';
  document.body.innerHTML = `
    <div class="Root__main-view"><div class="acc-page"><div class="acc-grid">
      <div class="acc-card" data-uri="spotify:playlist:p" tabindex="0"><div class="acc-cover"><img src="cover:p"></div><div class="acc-name">Grace</div></div>
    </div></div></div>`;
}
/** Spotify's page arriving, as React draws it */
function spotifyPage(html: string) {
  const main = document.querySelector('.Root__main-view')!;
  main.innerHTML = html;
}
const flying = () => document.querySelector<HTMLElement>('.nib-flight');

describe('the flight', () => {
  it('lifts first, then lands exactly on the spot', () => {
    const f = flight({ left: 10, top: 20, width: 100, height: 100 }, { left: 210, top: 60, width: 200, height: 200 });
    expect(f[0]!.transform).toBe('translate(0, 0) scale(1)');
    expect(f[1]!.transform).toContain('translate(0, -8px)');
    expect(f.at(-1)!.transform).toBe('translate(200px, 40px) scale(2, 2)');
  });
  it('a name keeps its shape', () => {
    const f = flight({ left: 0, top: 0, width: 80, height: 20 }, { left: 0, top: 100, width: 600, height: 80 }, true);
    expect(f.at(-1)!.transform).toBe('translate(0px, 100px) scale(4, 4)');
  });
});

describe('pulled out', () => {
  let stop = () => {};
  beforeEach(() => {
    page();
    setAlbumOpens('pull');
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.matches('[data-testid="entity-image"]') ? rect(300, 80, 232, 232) : rect(40, 300, 160, 160);
    });
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
    setAlbumOpens('drop');
  });

  it("the cover flies to Spotify's own page, into its header, and its slot waits empty", async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/playlist/p'); // Spotify's page: Back works as on Spotify
    expect(flying()?.style.backgroundImage).toContain('cover:p');
    expect(document.querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('hidden');
    expect(document.body.classList.contains('nib-landing-cover')).toBe(true);
    spotifyPage('<section data-testid="playlist-page"><div data-testid="entity-image"></div><span data-testid="entityTitle"><h1>Grace</h1></span></section>');
    await waitFor(() => expect(flying()).toBeNull());
    expect(document.body.classList.contains('nib-landing-cover')).toBe(false);
  });

  it('opens the page all the same when it never finds where to land', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    const spotify = createFakeSpotify({ start: '/accueil' });
    const going = flyTo(spotify, 'spotify:playlist:p', document.querySelector('.acc-cover'));
    expect(spotify.location()).toBe('/playlist/p');
    await vi.advanceTimersByTimeAsync(3500);
    await going;
    expect(flying()).toBeNull();
    vi.useRealTimers();
  });

  it('Back to the 2D view flies the cover home into its slot', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    const home = startFlightsHome(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    spotifyPage('<div data-testid="entity-image" style="background-image: url(cover:p)"></div>');
    await waitFor(() => expect(flying()).toBeNull());
    spotify.navigate('/accueil');
    expect(flying()).toBeTruthy();
    page();
    await waitFor(() => expect(flying()).toBeNull());
    home();
  });
});

describe('a name', () => {
  it("flies into the title of the artist's page", async () => {
    document.body.innerHTML = '<div class="Root__main-view"></div><button id="who">Sea Band</button>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(10, 10, 80, 20));
    const spotify = createFakeSpotify();
    const going = flyTo(spotify, 'spotify:artist:sea', document.getElementById('who'));
    expect(spotify.location()).toBe('/artist/sea');
    expect(flying()?.textContent).toBe('Sea Band');
    expect(document.body.classList.contains('nib-landing-name')).toBe(true);
    spotifyPage('<span data-testid="entityTitle"><h1>Sea Band</h1></span>');
    await going;
    expect(flying()).toBeNull();
    expect(screen.getByRole('heading', { name: 'Sea Band' })).toBeTruthy();
    vi.restoreAllMocks();
  });
});
