// The arrow keys from cover to cover (src/twod/arrows.ts).
import { fireEvent } from '@testing-library/dom';
import { startArrows, toward } from '../src/twod/arrows';

/** a grid of `n`, `columns` to a row, each a little askew */
const grid = (n: number, columns: number, top = 0) => Array.from({ length: n }, (_, i) => ({ left: (i % columns) * 100, top: top + Math.floor(i / columns) * 130 + ((i * 7) % 5), width: 90, height: 110 }));

it('goes sideways one at a time, up and down to the one above or below', () => {
  const b = grid(11, 4);
  expect(toward('ArrowRight', 3, b)).toBe(4);
  expect(toward('ArrowLeft', 0, b)).toBe(-1);
  expect(toward('ArrowRight', 10, b)).toBe(-1);
  expect(toward('ArrowDown', 1, b)).toBe(5);
  expect(toward('ArrowUp', 5, b)).toBe(1);
  expect(toward('ArrowUp', 2, b)).toBe(-1);
  expect(toward('ArrowDown', 7, b)).toBe(10); // the last row is short: the nearest there is
  expect(toward('ArrowDown', 9, b)).toBe(-1);
});

it('crosses a drop-down, and from one shelf to the next', () => {
  expect(toward('ArrowDown', 2, [...grid(4, 4), ...grid(4, 4, 700)])).toBe(6);
});

it('moves the focus between covers, and leaves the keys alone anywhere else', async () => {
  document.body.innerHTML = '<div class="acc-page"><div class="acc-tile" tabindex="0"><button>play</button></div><div class="acc-tile" tabindex="0"></div><input></div>';
  const [one, two] = document.querySelectorAll<HTMLElement>('.acc-tile');
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 9, height: 9 } as DOMRect);
  const stop = startArrows();
  one!.focus();
  expect(await fireEvent.keyDown(one!, { key: 'ArrowRight' })).toBe(false);
  expect(document.activeElement).toBe(two);
  expect(await fireEvent.keyDown(document.querySelector('input')!, { key: 'ArrowLeft' })).toBe(true);
  expect(await fireEvent.keyDown(two!, { key: 'ArrowLeft', altKey: true })).toBe(true);
  stop();
  vi.restoreAllMocks();
});

it("Ctrl+F is the 2D view's search, and Down from it the first cover", async () => {
  document.body.innerHTML = '<div class="acc-page"><label class="acc-search"><input type="search"></label><div class="acc-tile" tabindex="0"></div></div>';
  const field = document.querySelector('input')!;
  const stop = startArrows();
  expect(await fireEvent.keyDown(document.body, { key: 'f' })).toBe(true);
  expect(await fireEvent.keyDown(document.body, { key: 'f', metaKey: true })).toBe(false);
  expect(document.activeElement).toBe(field);
  await fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(document.querySelector('.acc-tile'));
  document.body.insertAdjacentHTML('beforeend', '<div class="nib-pull"></div>');
  expect(await fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true })).toBe(true);
  stop();
});

it("on a side of the 2D view with no search of its own, Ctrl+F is Spotify's at the top", async () => {
  document.body.innerHTML = '<input data-testid="search-input"><div class="acc-page"></div>';
  const stop = startArrows();
  expect(await fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true })).toBe(false);
  expect(document.activeElement).toBe(document.querySelector('input'));
  document.querySelector('.acc-page')!.remove();
  (document.activeElement as HTMLElement).blur();
  expect(await fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true })).toBe(true);
  stop();
});

it('Enter in the search presses Enter on the first cover found; with nothing looked for or found, nothing', async () => {
  document.body.innerHTML = '<div class="acc-page"><label class="acc-search"><input type="search"></label><div class="acc-tile" tabindex="0"></div></div>';
  const field = document.querySelector('input')!;
  const tile = document.querySelector<HTMLElement>('.acc-tile')!;
  const pressed = vi.fn();
  tile.addEventListener('keydown', (e) => pressed(e.key));
  const stop = startArrows();
  await fireEvent.keyDown(field, { key: 'Enter' });
  expect(pressed).not.toHaveBeenCalled();
  field.value = 'moon';
  await fireEvent.keyDown(field, { key: 'Enter' });
  expect(pressed).toHaveBeenCalledExactlyOnceWith('Enter');
  tile.remove();
  field.focus();
  await fireEvent.keyDown(field, { key: 'Enter' });
  expect(document.activeElement).toBe(field);
  stop();
});
