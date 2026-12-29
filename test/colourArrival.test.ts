// A record's own colours as it is taken out (room.svelte.ts, dressIn): read from a small copy of the cover, there at once
// when they can be, faded in when they come after it has been seen.
import * as coverColours from '../src/lib/coverColours';
import { midCover } from '../src/lib/imageUrl';
import { dressIn, pageRoomNow } from '../src/lib/room.svelte';
import { settings } from '../src/lib/settings.svelte';

const id = 'c'.repeat(24);
const big = `https://i.scdn.co/image/ab67616d0000b273${id}`;
const look = { palette: null, tone: { main: '#335544', accent: '#66cc88', light: 0.3 }, blur: null };
let give: (l: any) => void;
let el: HTMLElement;
let uri = 0;
const frame = () => new Promise((r) => setTimeout(r, 60));

beforeEach(() => {
  el = document.createElement('div');
  el.innerHTML = '<section class="drop"><p>song</p></section>';
  document.body.appendChild(el);
  vi.spyOn(coverColours, 'coverColours').mockImplementation(() => new Promise((r) => (give = r)));
  (Element.prototype as any).animate = vi.fn(() => ({ finished: new Promise(() => {}) }));
});
afterEach(() => {
  settings.lite = false;
  el.remove();
  vi.restoreAllMocks();
  delete (Element.prototype as any).animate;
});

it('the 300-pixel copy is read, not the whole picture', () => {
  expect(midCover(big)).toBe(big.replace('b273', '1e02'));
  expect(midCover(`https://mosaic.scdn.co/640/${id}`)).toBe(`https://mosaic.scdn.co/300/${id}`);
  expect(midCover(`https://i.scdn.co/image/ab67706c0000da84${id}`)).toBeNull();
});

it('there before it is first drawn: it just has them', async () => {
  dressIn(el, `spotify:album:q${uri++}`, big);
  give(look);
  await Promise.resolve();
  await vi.waitFor(() => expect(el.dataset.nibPage).toBeTruthy(), { interval: 1 });
  expect(el.querySelector('.nib-was')).toBeNull();
});

it('later: the old fades off the new, under the songs; not in Lite mode', async () => {
  const known = `spotify:album:q${uri++}`;
  dressIn(el, known, big);
  await frame();
  give(look);
  await vi.waitFor(() => expect(el.dataset.nibPage).toBeTruthy());
  expect(el.querySelector('.drop')!.firstElementChild!.className).toBe('nib-was');
  // (known now: the next time at once)
  expect(pageRoomNow(known)).toBeTruthy();

  el.querySelector('.nib-was')!.remove();
  settings.lite = true;
  dressIn(el, `spotify:album:q${uri++}`, big);
  await frame();
  give(look);
  await frame();
  expect(el.querySelector('.nib-was')).toBeNull();
});
