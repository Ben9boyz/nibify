// Covers and their colours on a line that dropped for a moment (src/lib/pictures.ts).
import { lookFor, startPictures } from '../src/lib/pictures';

let stop = () => {};
beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div class="acc-page"><img src="https://i.scdn.co/image/a"></div><img id="spotifys" src="https://i.scdn.co/image/b">';
  stop = startPictures();
});
afterEach(() => (stop(), vi.useRealTimers()));

const failing = (sel: string) => {
  const img = document.querySelector<HTMLImageElement>(sel)!;
  Object.defineProperty(img, 'complete', { value: true });
  let width = 0;
  Object.defineProperty(img, 'naturalWidth', { get: () => width });
  const set = vi.spyOn(img, 'setAttribute');
  return { asked: () => set.mock.calls.length, fails: () => img.dispatchEvent(new Event('error')), loads: () => (width = 300) };
};

it('a cover that failed is asked for a few times more, then when the network is back, until it is there', () => {
  const c = failing('.acc-page img');
  c.fails();
  vi.advanceTimersByTime(3900);
  expect(c.asked()).toBe(0);
  for (let i = 0; i < 6; i++) {
    vi.advanceTimersByTime(41000);
    if (c.asked() > i) c.fails();
  }
  expect(c.asked()).toBe(3);
  window.dispatchEvent(new Event('online'));
  expect(c.asked()).toBe(4);
  const img = document.querySelector<HTMLImageElement>('.acc-page img')!;
  expect(img.dataset.nibFailed).toBe('');
  c.loads();
  img.dispatchEvent(new Event('load'));
  expect(img.dataset.nibFailed).toBeUndefined();
  window.dispatchEvent(new Event('online'));
  expect(c.asked()).toBe(4);
});

it("one no longer on the page, and Spotify's own, are left alone", () => {
  const gone = failing('.acc-page img');
  const own = failing('#spotifys');
  gone.fails();
  own.fails();
  document.querySelector('.acc-page')!.remove();
  vi.advanceTimersByTime(100000);
  window.dispatchEvent(new Event('online'));
  expect([gone.asked(), own.asked()]).toEqual([0, 0]);
});

it("a cover's colours come when it can be read after all", async () => {
  const look = { palette: ['#111111', '#222222', '#333333'] } as any;
  const read = vi.fn().mockResolvedValueOnce(null).mockResolvedValue(look);
  const got = vi.fn();
  const off = lookFor('x', got, read);
  await vi.advanceTimersByTimeAsync(10);
  expect(got.mock.calls).toEqual([[null]]);
  await vi.advanceTimersByTimeAsync(4000);
  expect(got).toHaveBeenLastCalledWith(look);
  window.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(100);
  expect(read).toHaveBeenCalledTimes(2);
  off();
});
