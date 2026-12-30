// Spotify's small cover in the bottom bar, fetched before its song plays (src/lib/barCover.ts).
import { barCoverAhead } from '../src/lib/barCover';

const at = (size: string, id: string) => `https://i.scdn.co/image/ab67616d0000${size}${id}`;
const asked: string[] = [];

it('is asked for in the size the bar shows, once, and not the one it shows already', () => {
  vi.stubGlobal('Image', class {
    crossOrigin: string | null = null;
    set src(url: string) {
      asked.push(url);
    }
  });
  barCoverAhead(at('b273', 'aa11'));
  expect(asked).toEqual([]); // (no bar)
  document.body.innerHTML = `<button data-testid="cover-art-button"><img src="${at('4851', 'cc33')}"></button>`;
  barCoverAhead(at('b273', 'aa11'));
  barCoverAhead(at('1e02', 'aa11'));
  barCoverAhead(at('1e02', 'cc33'));
  barCoverAhead('https://mosaic.scdn.co/640/aa');
  barCoverAhead(null);
  expect(asked).toEqual([at('4851', 'aa11')]);
  vi.unstubAllGlobals();
});
