import { render } from '@testing-library/svelte';
import Turntable from '../src/parts/Turntable.svelte';

it('the lamp on the plinth is lit while a record turns, and only then', async () => {
  const { rerender } = render(Turntable, { label: 'x', description: 'x', deck: 'wood', playing: true });
  const lit = () => document.querySelector('.knobs')!.classList.contains('lit');
  expect(lit()).toBe(true);
  await rerender({ playing: false });
  expect(lit()).toBe(false);
  await rerender({ playing: true, blank: true });
  expect(lit()).toBe(false);
  // (without a body, the record and the arm alone)
  await rerender({ deck: 'none' });
  expect(document.querySelector('.knobs')).toBeNull();
  expect(document.querySelector('.arm')).toBeTruthy();
});
