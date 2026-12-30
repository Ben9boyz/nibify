// The cover pressed in nibify's own player goes to its place on the page it opens; a name just opens its page.
import { setHome } from '../src/lib/settings.svelte';
import { flight, flyTo } from '../src/lib/fly';
import { createFakeSpotify } from '../src/spotify/fake';

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;

const flying = () => document.querySelector<HTMLElement>('.nib-flight');

// (to Spotify's own pages: with nibify's Home they'd open in nibify, links.test.ts)
beforeEach(() => setHome('spotify'));
afterEach(() => setHome('nibify'));

describe('the flight', () => {
  it('lifts first, then lands exactly on the spot', () => {
    const f = flight({ left: 10, top: 20, width: 100, height: 100 }, { left: 210, top: 60, width: 200, height: 200 });
    expect(f[0]!.transform).toBe('translate(0, 0) scale(1)');
    expect(f[1]!.transform).toContain('translate(0, -8px)');
    expect(f.at(-1)!.transform).toBe('translate(200px, 40px) scale(2, 2)');
  });
});

it('a cover goes to its place on the page, or lets go when there is none', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
  document.body.innerHTML = '<div class="Root__main-view"></div><img id="cover" src="cover:p">';
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(40, 300, 160, 160));
  const spotify = createFakeSpotify({ start: '/search' });
  const going = flyTo(spotify, 'spotify:playlist:p', document.querySelector('#cover'));
  expect(spotify.location()).toBe('/playlist/p');
  expect(document.querySelector<HTMLElement>('.nib-flight')!.style.backgroundImage).toContain('cover:p');
  await vi.advanceTimersByTimeAsync(3500);
  await going;
  expect(flying()).toBeNull();
  expect(document.body.className).not.toContain('nib-landing');
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a name', () => {
  it.each(['artist', 'album', 'playlist', 'track'])("doesn't fly: %s pages just open", async (kind) => {
    document.body.innerHTML = '<div class="Root__main-view"></div><button id="who">Sea Band</button>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(10, 10, 80, 20));
    const spotify = createFakeSpotify();
    await flyTo(spotify, `spotify:${kind}:sea`, document.getElementById('who'));
    expect(spotify.location()).toBe(`/${kind}/sea`);
    expect(flying()).toBeNull();
    expect(document.body.className).not.toContain('nib-landing');
    vi.restoreAllMocks();
  });
});
