// #8: the 2D view's album cards lie tilted like records on a table; the playing one straightens, lifts and wears
// the room's accent.
import type { Round } from '../src/lib/round';
import { dressCards, roundSquare, gapsRound, tiltFor } from '../src/twod/cards';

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

  it('while its record is on, ▶ is ⏸ and pauses; paused, it is ▶ again and plays as before', () => {
    grid('spotify:album:one', 'spotify:album:two');
    let started = 0;
    for (const c of document.querySelectorAll('.acc-card')) {
      const b = c.appendChild(Object.assign(document.createElement('button'), { className: 'acc-play' }));
      b.setAttribute('aria-label', 'Play it');
      b.addEventListener('click', () => started++);
    }
    const [one, two] = [...document.querySelectorAll<HTMLElement>('.acc-play')];
    let on = true;
    const dressed = dressCards({ playing: () => ['spotify:album:one'], on: () => on, pause: () => (on = false) });
    expect([one!.getAttribute('aria-label'), two!.getAttribute('aria-label')]).toEqual(['Pause', 'Play it']);
    one!.click();
    expect([on, started]).toEqual([false, 0]);
    dressed.refresh();
    expect(one!.getAttribute('aria-label')).toBe('Play it');
    one!.click();
    two!.click();
    expect(started).toBe(2);
    dressed();
  });
});

describe('▶ on a cover, and how far you are', () => {
  it('has a gap where each song begins, and none for one too short to be seen', () => {
    const gaps = (cuts: number[]) => gapsRound(cuts).match(/transparent/g)!.length;
    expect(gaps([])).toBe(2); // (either side of the top)
    expect(gaps([0.25, 0.5])).toBe(4);
    expect(gaps([0.25, 0.2505, 0.5])).toBe(4);
  });

  it('▶ on an album or playlist is nibify’s own Play, not the page’s, which goes on where Spotify was', async () => {
    grid('spotify:album:one', 'spotify:artist:two');
    const theirs = vi.fn();
    for (const c of document.querySelectorAll('.acc-card')) c.append(Object.assign(document.createElement('button'), { className: 'acc-play', onclick: theirs }));
    const play = vi.fn(async () => {});
    const stop = dressCards({ playing: () => [], play });
    document.querySelectorAll<HTMLElement>('.acc-play')[0]!.click();
    expect(play).toHaveBeenCalledWith('spotify:album:one');
    expect(theirs).not.toHaveBeenCalled();
    document.querySelectorAll<HTMLElement>('.acc-play')[1]!.click();
    expect(theirs).toHaveBeenCalledTimes(1);
    stop();
  });

  it('the outline: evenly round the square, closed at the end, gone when cleared', () => {
    expect([0, 0.125, 0.25, 0.5, 0.75, 1].map(roundSquare)).toEqual([0, 0.125, 0.25, 0.5, 0.75, 1]);
    // (a quarter of the way from the corner to the side's middle is less than a quarter of that angle's turn)
    expect(roundSquare(0.0625)).toBeCloseTo(Math.atan(0.5) / (2 * Math.PI), 3);
    grid('spotify:album:one');
    const round = (far: number): Round => ({ far, cuts: [] });
    let far: Round | null = round(0.5);
    let rev = 0;
    const cards = dressCards({ playing: () => [], round: () => far, rev: () => rev });
    const one = at('spotify:album:one');
    expect([one.dataset.nibFar, one.style.getPropertyValue('--nib-round')]).toEqual(['some', 'conic-gradient(var(--nib-lit) 0.5turn, var(--nib-dim) 0)']);
    far = round(1);
    rev++;
    cards.refresh();
    expect(one.dataset.nibFar).toBe('all');
    // (turned off in Settings, or cleared)
    far = null;
    rev++;
    cards.refresh();
    expect(one.dataset.nibFar).toBeUndefined();
    cards();
  });
});
