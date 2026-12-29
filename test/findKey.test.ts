import { fireEvent } from '@testing-library/svelte';
import { onFind } from '../src/lib/findKey';

it('Ctrl+F counts once, by its press or, when that never comes, its release; a plain f never', async () => {
  const take = vi.fn(() => true);
  const off = onFind(take);
  const f = { key: 'f', code: 'KeyF' };
  await fireEvent.keyDown(document.body, { ...f, ctrlKey: true });
  await fireEvent.keyUp(document.body, { ...f, ctrlKey: true });
  expect(take).toHaveBeenCalledTimes(1);
  await fireEvent.keyUp(document.body, { ...f, ctrlKey: true });
  expect(take).toHaveBeenCalledTimes(2);
  // Ctrl let go of first
  await fireEvent.keyUp(document.body, { key: 'Control' });
  await fireEvent.keyUp(document.body, f);
  expect(take).toHaveBeenCalledTimes(3);
  await fireEvent.keyDown(document.body, f);
  await fireEvent.keyUp(document.body, f);
  expect(take).toHaveBeenCalledTimes(3);
  // the one that came last is asked first; what it leaves goes on to the one before
  const no = vi.fn(() => false);
  const off2 = onFind(no);
  await fireEvent.keyDown(document.body, { ...f, metaKey: true });
  expect([no.mock.calls.length, take.mock.calls.length]).toEqual([1, 4]);
  off2();
  off();
});
