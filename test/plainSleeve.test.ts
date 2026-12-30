// A cover that can't be loaded: a plain sleeve with the record's letter in its place, still asked for, and gone as it comes.
import { startPictures } from '../src/lib/pictures';

let stop: () => void;
afterEach(() => stop());

it('stands in with the letter, and leaves the picture itself to be asked for again', () => {
  document.body.innerHTML = `<div class="acc-page"><div class="acc-card"><div class="acc-cover"><img src="https://i.test/a"></div><div class="acc-name">&lt;Low Tide</div></div></div><img class="cover" data-letter="S" src="https://i.test/c"><img id="theirs" src="https://i.test/b">`;
  stop = startPictures();
  const [grid, ours, theirs] = [...document.querySelectorAll('img')];
  for (const img of [grid!, ours!, theirs!]) img.dispatchEvent(new Event('error'));
  const drawn = (img: HTMLElement) => decodeURIComponent(img.style.getPropertyValue('--nib-plain'));
  expect(drawn(ours!)).toContain('>S</text>');
  expect(drawn(grid!)).toContain('>&lt;</text>');
  expect(theirs!.dataset.nibFailed).toBeUndefined();
  expect(grid!.getAttribute('src')).toBe('https://i.test/a');
  grid!.dispatchEvent(new Event('load'));
  expect(grid!.dataset.nibFailed).toBeUndefined();
  expect(drawn(grid!)).toBe('');
});
