// The address a cover's colours are read from: Spotify's own `spotify:image:` form shows as a picture, but a page may not
// look at its dots; the https form of the same picture it may.
import { coverColours, colourReport } from '../src/lib/coverColours';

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
