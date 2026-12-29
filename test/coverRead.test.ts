// The address a cover's colours are read from: Spotify's own `spotify:image:` form shows as a picture, but a page may not
// look at its dots; the https form of the same picture it may.
import { coverColours, colourReport } from '../src/lib/coverColours';
import { coversLoaded } from '../src/lib/devreport';

const asked: string[] = [];
let fails = false;
class Pic {
  crossOrigin = '';
  decoding = '';
  onload: () => void = () => {};
  onerror: () => void = () => {};
  set src(url: string) {
    asked.push(url);
    // (jsdom has no canvas to draw it on: all that matters here is what was asked for)
    queueMicrotask(() => (fails ? this.onerror() : this.onload()));
  }
}
beforeEach(() => {
  asked.length = 0;
  vi.stubGlobal('Image', Pic);
});
afterEach(() => vi.unstubAllGlobals());

const id = 'd'.repeat(24);

it("Spotify's own address of a cover is read by its https one", async () => {
  await coverColours(`spotify:image:ab67706c0000da84${id}`);
  expect(asked).toEqual([`https://i.scdn.co/image/ab67706c0000da84${id}`]);
  asked.length = 0;
  await coverColours(`spotify:image:ab67616d0000b273${id}`);
  expect(asked[0]).toBe(`https://i.scdn.co/image/ab67616d00001e02${id}`);
});

it('the report says how it went, without the address', async () => {
  fails = true;
  await coverColours(`spotify:image:ab67706c0000da84${'e'.repeat(24)}`);
  expect(colourReport()).toMatch(/could not be read/);
  expect(colourReport()).toMatch(/i\.scdn\.co/);
  expect(colourReport()).not.toContain('eee');
});

it('the report counts the covers by kind and size, and never says which', () => {
  document.body.innerHTML = [1, 2, 3].map((n) => `<div class="acc-tile-img"><img src="${n === 3 ? 'data:x' : `spotify:image:ab67706c0000da84${String(n).repeat(24)}`}"></div>`).join('');
  for (const i of document.images) Object.defineProperty(i, 'naturalWidth', { value: 640 });
  expect(coversLoaded()).toBe('2 × ab67706c0000da84 640 px, shown at 0 | 1 × other 640 px, shown at 0');
});
