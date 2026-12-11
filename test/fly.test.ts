// Pulled out: the cover turns over into the sleeve Spotify's own page floats in; a name flies into the page's title;
// Back to the 2D view turns the sleeve back over to the cover and slides it home into its slot.
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { flight, flip, flyTo, startFlightsHome } from '../src/lib/fly';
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

describe('the turn', () => {
  const slot = { left: 40, top: 300, width: 160, height: 160 };
  const sleeve = { left: 12, top: 12, width: 900, height: 700 };
  it('lifts out of the slot, then turns over as it grows to fill the sleeve', () => {
    const f = flip(slot, sleeve);
    expect(f[0]).toMatchObject({ left: '40px', top: '300px', width: '160px', transform: 'perspective(1800px) rotateY(0deg)' });
    expect(f[1]!.width).toBe('200px');
    expect(f.at(-1)).toMatchObject({ left: '12px', top: '12px', width: '900px', height: '700px', transform: 'perspective(1800px) rotateY(180deg)' });
  });
  it('backwards, it starts turned over in the sleeve and ends on the cover in its slot', () => {
    const f = flip(slot, sleeve, true);
    expect(f[0]).toMatchObject({ left: '12px', transform: 'perspective(1800px) rotateY(180deg)', offset: 0 });
    expect(f.at(-1)).toMatchObject({ left: '40px', width: '160px', transform: 'perspective(1800px) rotateY(0deg)', offset: 1 });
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

  it("the cover turns over into Spotify's own page, which shows once it has landed; its slot waits empty", async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    // (the turn itself, caught mid-way: the test's animations finish at once)
    const going = flyTo(spotify, 'spotify:playlist:p', document.querySelector('.acc-cover'));
    expect(spotify.location()).toBe('/playlist/p'); // Spotify's page: Back works as on Spotify
    const turning = document.querySelector<HTMLElement>('.nib-flip')!;
    expect(turning.querySelector<HTMLElement>('.nib-flip-front')!.style.backgroundImage).toContain('cover:p');
    expect(turning.querySelector('.nib-flip-back')).toBeTruthy();
    expect(document.querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('hidden');
    expect(document.body.classList.contains('nib-flipping')).toBe(true);
    await going;
    expect(document.querySelector('.nib-flip')).toBeNull();
    expect(document.body.classList.contains('nib-flipping')).toBe(false);
    expect(document.querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('');
  });

  it('a click on a card turns it over (Tune the room → Album opens → Pulled out)', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/playlist/p');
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

  it('Back to the 2D view turns the sleeve back over to the cover, home into its slot', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    const home = startFlightsHome(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    await waitFor(() => expect(document.querySelector('.nib-flip')).toBeNull());
    spotifyPage('<div data-testid="entity-image"></div>');
    spotify.navigate('/accueil');
    const turning = document.querySelector<HTMLElement>('.nib-flip')!;
    expect(turning.style.transform).toContain('rotateY(180deg)');
    page();
    await waitFor(() => expect(turning.querySelector<HTMLElement>('.nib-flip-front')!.style.backgroundImage).toContain('cover:p'));
    await waitFor(() => expect(document.querySelector('.nib-flip')).toBeNull());
    expect(document.querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('');
    home();
  });

  it('a drop-down name still flies, as it did', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    document.body.insertAdjacentHTML('beforeend', '<a id="song">Grace</a>');
    const going = flyTo(spotify, 'spotify:album:a', document.getElementById('song'));
    expect(document.querySelector('.nib-flight.name')).toBeTruthy();
    expect(document.querySelector('.nib-flip')).toBeNull();
    spotifyPage('<span data-testid="entityTitle"><h1>Grace</h1></span>');
    await going;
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
