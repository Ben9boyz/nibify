// Album opens → Spotify's page: the cover turns over into the sleeve Spotify's own page floats in; a name flies into the page's title;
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
  it('lands on the sleeve exactly: in from every side, centred, no wider than the sleeve gets', async () => {
    document.body.innerHTML = '<div class="Root__main-view"></div><div class="acc-card" data-uri="spotify:album:a"><div class="acc-cover"></div></div>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.matches('.Root__main-view') ? rect(100, 60, 1600, 900) : rect(140, 300, 160, 160);
    });
    const turns: Keyframe[][] = [];
    const animate = Element.prototype.animate;
    vi.spyOn(Element.prototype, 'animate').mockImplementation(function (this: Element, k, o) {
      if (this.classList.contains('nib-flip')) turns.push(k as Keyframe[]);
      return animate.call(this, k, o);
    });
    await flyTo(createFakeSpotify(), 'spotify:album:a', document.querySelector('.acc-cover'));
    // 1600 wide: 1180 at most, centred (210 each side); 32 in from the top and the bottom
    expect(turns[0]!.at(-1)).toMatchObject({ left: '310px', top: '92px', width: '1180px', height: '836px' });
    vi.restoreAllMocks();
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

  it("a click on a card turns it over (Tune the room → Album opens → Spotify's page)", async () => {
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

  it('flies home from a page opened inside the sleeve too (an artist from the playlist), but not after leaving it', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    const home = startFlightsHome(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    await waitFor(() => expect(document.querySelector('.nib-flip')).toBeNull());
    spotify.navigate('/artist/x');
    spotifyPage('<div data-testid="entity-image"></div>');
    spotify.backBy(2);
    expect(spotify.location()).toBe('/accueil');
    expect(document.querySelector('.nib-flip')).toBeTruthy();
    page();
    await waitFor(() => expect(document.querySelector('.nib-flip')).toBeNull());
    // (out of the sleeve to search and home again: nothing flies)
    await fireEvent.click(document.querySelector('.acc-card')!);
    await waitFor(() => expect(document.querySelector('.nib-flip')).toBeNull());
    spotify.navigate('/search');
    spotify.navigate('/accueil');
    expect(document.querySelector('.nib-flip')).toBeNull();
    home();
  });

  it('goes home to where its slot comes to rest, not where the 2D view first drew it', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    const home = startFlightsHome(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    await waitFor(() => expect(document.querySelector('.nib-flip')).toBeNull());
    spotify.navigate('/playlist/p');
    spotify.navigate('/accueil');
    const turns: Keyframe[][] = [];
    const animate = Element.prototype.animate;
    vi.spyOn(Element.prototype, 'animate').mockImplementation(function (this: Element, k, o) {
      if (this.classList.contains('nib-flip')) turns.push(k as Keyframe[]);
      return animate.call(this, k, o);
    });
    page();
    // (the grid's scroll is put back a moment later: the slot moves down)
    let settledAt = 300;
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
      return this.matches('.acc-cover') ? rect(40, settledAt, 160, 160) : rect(0, 0, 1000, 800);
    });
    setTimeout(() => (settledAt = 520), 40);
    await waitFor(() => expect(turns.length).toBeGreaterThan(0), { timeout: 2000 });
    expect(turns.at(-1)!.at(-1)).toMatchObject({ top: '520px' });
    home();
  });

  it('going home, it turns at once toward its slot in the still copy of the 2D view, not waiting for Spotify to draw it again', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    const home = startFlightsHome(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    await waitFor(() => expect(document.querySelector('.nib-flip')).toBeNull());
    // (the copy lying over the real view as you go home; the real one is still empty)
    document.querySelector('.Root__main-view')!.innerHTML =
      '<p>Loading…</p><div class="nib-home-under leaving"><div class="acc-card" data-nib-was="spotify:playlist:p"><div class="acc-cover" style="visibility: hidden"></div></div></div>';
    const turns: Keyframe[][] = [];
    const animate = Element.prototype.animate;
    vi.spyOn(Element.prototype, 'animate').mockImplementation(function (this: Element, k, o) {
      if (this.classList.contains('nib-flip')) turns.push(k as Keyframe[]);
      return animate.call(this, k, o);
    });
    spotify.navigate('/accueil');
    await waitFor(() => expect(turns.length).toBe(1), { timeout: 100 });
    await waitFor(() => expect(document.querySelector<HTMLElement>('.nib-home-under .acc-cover')!.style.visibility).toBe(''));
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
  it("doesn't fly for an artist: their page just opens", async () => {
    document.body.innerHTML = '<div class="Root__main-view"></div><button id="who">Sea Band</button>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(10, 10, 80, 20));
    const spotify = createFakeSpotify();
    await flyTo(spotify, 'spotify:artist:sea', document.getElementById('who'));
    expect(spotify.location()).toBe('/artist/sea');
    expect(flying()).toBeNull();
    expect(document.body.classList.contains('nib-landing-name')).toBe(false);
    vi.restoreAllMocks();
  });

  it("flies into the title of a song's or an album's page", async () => {
    document.body.innerHTML = '<div class="Root__main-view"></div><button id="who">Sea Band</button>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(10, 10, 80, 20));
    const spotify = createFakeSpotify();
    const going = flyTo(spotify, 'spotify:album:sea', document.getElementById('who'));
    expect(spotify.location()).toBe('/album/sea');
    expect(flying()?.textContent).toBe('Sea Band');
    expect(document.body.classList.contains('nib-landing-name')).toBe(true);
    spotifyPage('<span data-testid="entityTitle"><h1>Sea Band</h1></span>');
    await going;
    expect(flying()).toBeNull();
    expect(screen.getByRole('heading', { name: 'Sea Band' })).toBeTruthy();
    vi.restoreAllMocks();
  });
});
