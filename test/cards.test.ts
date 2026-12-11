// #8: the 2D view's album cards lie tilted like records on a table; the playing one straightens, lifts and wears
// the room's accent.
import { dressCards, tiltFor } from '../src/twod/cards';

const settle = () => new Promise((r) => setTimeout(r, 40));

function grid(...uris: string[]): HTMLElement {
  const g = document.createElement('div');
  g.className = 'acc-grid';
  for (const uri of uris) g.appendChild(card(uri));
  document.body.appendChild(g);
  return g;
}
function card(uri: string): HTMLElement {
  const c = document.createElement('div');
  c.className = 'acc-card';
  c.dataset.uri = uri;
  return c;
}
const at = (uri: string) => document.querySelector<HTMLElement>(`[data-uri="${uri}"]`)!;

afterEach(() => (document.body.innerHTML = ''));

describe('the tilt', () => {
  it('is the same for an album every time, small, and differs between albums', () => {
    const uris = Array.from({ length: 40 }, (_, i) => `spotify:album:a${i}`);
    for (const u of uris) {
      expect(tiltFor(u)).toBe(tiltFor(u));
      expect(Math.abs(tiltFor(u))).toBeLessThanOrEqual(2.5);
    }
    expect(new Set(uris.map(tiltFor)).size).toBeGreaterThan(10);
  });
});

describe('the cards', () => {
  it('get their tilt, and so do cards React adds later', async () => {
    grid('spotify:album:one');
    const stop = dressCards({ playing: () => [] });
    expect(at('spotify:album:one').style.getPropertyValue('--nib-tilt')).toBe(`${tiltFor('spotify:album:one')}deg`);
    document.querySelector('.acc-grid')!.appendChild(card('spotify:album:two'));
    await settle();
    expect(at('spotify:album:two').style.getPropertyValue('--nib-tilt')).toBe(`${tiltFor('spotify:album:two')}deg`);
    stop();
  });

  it('mark the playing album (or the playlist it plays from), and follow the song', async () => {
    grid('spotify:album:one', 'spotify:album:two', 'spotify:playlist:mix');
    let playing = ['spotify:album:one', 'spotify:playlist:mix'];
    const dressed = dressCards({ playing: () => playing });
    expect(at('spotify:album:one').classList.contains('nib-playing')).toBe(true);
    expect(at('spotify:playlist:mix').classList.contains('nib-playing')).toBe(true);
    expect(at('spotify:album:two').classList.contains('nib-playing')).toBe(false);
    playing = ['spotify:album:two'];
    dressed.refresh();
    expect(at('spotify:album:one').classList.contains('nib-playing')).toBe(false);
    expect(at('spotify:album:two').classList.contains('nib-playing')).toBe(true);
    dressed();
  });

  it("tilts and marks the My playlists tab's tiles too", () => {
    const g = document.createElement('div');
    g.className = 'acc-tiles';
    g.innerHTML = '<div class="acc-tile" data-uri="spotify:playlist:p"></div>';
    document.body.appendChild(g);
    const dressed = dressCards({ playing: () => ['spotify:playlist:p'] });
    expect(at('spotify:playlist:p').style.getPropertyValue('--nib-tilt')).toBe(`${tiltFor('spotify:playlist:p')}deg`);
    expect(at('spotify:playlist:p').classList.contains('nib-playing')).toBe(true);
    dressed();
  });
});
