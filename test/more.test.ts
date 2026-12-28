// The 2D view's long grids (My albums) load their next covers as you scroll near the end, as Spotify's own pages do:
// compact's "Show more" button is pressed for you, out of sight.
import { startAutoMore } from '../src/twod/more';

const more = (top: number) => {
  document.body.innerHTML = '<div class="acc-more"><button class="acc-chip">Show more (120 left)</button></div>';
  const b = document.querySelector('button')!;
  b.getBoundingClientRect = () => ({ top, bottom: top + 30, left: 0, right: 0, width: 0, height: 30, x: 0, y: top, toJSON() {} });
  const clicked = vi.fn();
  b.addEventListener('click', clicked);
  return clicked;
};

describe('loading more as you scroll', () => {
  let stop = () => {};
  afterEach(() => stop());

  it('presses Show more when the end of the grid comes near', async () => {
    const clicked = more(innerHeight + 300);
    stop = startAutoMore({ everyMs: 5 });
    await new Promise((r) => setTimeout(r, 20));
    expect(clicked).toHaveBeenCalled();
  });

  it('leaves it while the end is still far below', async () => {
    const clicked = more(innerHeight + 5000);
    stop = startAutoMore({ everyMs: 5 });
    await new Promise((r) => setTimeout(r, 20));
    expect(clicked).not.toHaveBeenCalled();
  });

  it('goes on to the last cover, though it stays the same button', async () => {
    const clicked = more(0);
    const b = document.querySelector('button')!;
    let left = 500;
    b.addEventListener('click', () => {
      left -= 96;
      if (left > 0) b.textContent = `Show more (${left} left)`;
      else b.parentElement!.remove();
    });
    stop = startAutoMore({ everyMs: 5 });
    await vi.waitFor(() => expect(document.querySelector('.acc-more')).toBeNull());
    expect(clicked).toHaveBeenCalledTimes(6);
  });

  it('presses it at most once while it waits for React', async () => {
    const clicked = more(0);
    stop = startAutoMore({ everyMs: 5 });
    await new Promise((r) => setTimeout(r, 30));
    expect(clicked).toHaveBeenCalledTimes(1);
  });
});
