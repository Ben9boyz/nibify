// nibify's own small menu (parts/Menu.svelte): one entry lit at a time, and a field that keeps what's being typed.
import { fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import Menu from '../src/parts/Menu.svelte';

const entries = ['One', 'Two', 'Three'].map((label) => ({ label, run: () => {} }));
const settled = async () => (await tick(), await tick());

it('the entry under the mouse is the one the arrows go on from', async () => {
  render(Menu, { props: { title: 'Columns', entries, anchor: null, onclose: () => {} } });
  await settled();
  const [one, , three] = screen.getAllByRole('menuitem');
  expect(document.activeElement).toBe(one);
  await fireEvent.pointerEnter(three!);
  expect(document.activeElement).toBe(three);
  await fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
  expect(document.activeElement).toBe(one);
});

it('while a name is typed, the mouse passing over an entry leaves the field alone', async () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ label: `List ${i}`, run: () => {} }));
  render(Menu, { props: { title: 'Add to…', entries: many, anchor: null, find: 'Find one', onclose: () => {} } });
  await settled();
  const field = screen.getByRole('textbox', { name: 'Find one' });
  expect(document.activeElement).toBe(field);
  await fireEvent.pointerEnter(screen.getAllByRole('menuitem')[3]!);
  expect(document.activeElement).toBe(field);
});
