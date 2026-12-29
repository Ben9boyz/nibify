// A cover on one of Spotify's own pages: it waits, unseen, till it's whole, and then fades in (src/lib/arrive.ts).
import { startArrivals } from '../src/lib/arrive';
import { createFakeSpotify } from '../src/spotify/fake';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("a page's pictures", () => {
  let stop = () => {};
  const made: { el: Element; paused: boolean }[] = [];
  beforeEach(() => {
    made.length = 0;
    document.body.innerHTML = '<div class="Root__main-view"><main></main></div>';
    HTMLElement.prototype.animate = function (this: HTMLElement) {
      const a = { el: this, paused: false };
      made.push(a);
      return { finished: new Promise(() => {}), pause: () => (a.paused = true), play: () => (a.paused = false) } as unknown as Animation;
    };
  });
  afterEach(() => {
    stop();
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  });
  const add = async (html: string) => {
    document.querySelector('main')!.insertAdjacentHTML('beforeend', html);
    // (jsdom loads no pictures, and calls every one of them there already)
    for (const img of document.images) Object.defineProperty(img, 'complete', { value: false, configurable: true });
    await tick();
    return made.filter((m) => m.el.tagName === 'IMG' && m.el.isConnected).slice(0);
  };

  it('waits for a cover still on its way, and shows it once it is there', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startArrivals(spotify);
    spotify.navigate('/search/test');
    const [cover] = await add('<div><img src="a.jpg"></div>');
    expect(cover!.paused).toBe(true);
    cover!.el.dispatchEvent(new Event('load'));
    expect(cover!.paused).toBe(false);
  });

  it('shows one that never comes, and one waiting when it stops', async () => {
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startArrivals(spotify);
    spotify.navigate('/album/a');
    const two = (await add('<div><img src="a.jpg"><img src="b.jpg"></div>'));
    two[0]!.el.dispatchEvent(new Event('error'));
    expect(two.map((m) => m.paused)).toEqual([false, true]);
    stop();
    expect(two.map((m) => m.paused)).toEqual([false, false]);
  });

  it("leaves the 2D view's covers alone", async () => {
    const spotify = createFakeSpotify({ start: '/search' });
    stop = startArrivals(spotify);
    spotify.navigate('/accueil');
    expect(await add('<div class="acc-page"><img src="a.jpg"></div>')).toEqual([]);
  });
});
