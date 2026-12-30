// A cover that can't be loaded (no internet, a file of your own) is the lettered card, not the browser's torn picture.
import { flushSync, mount, unmount } from 'svelte';
import Cover from '../src/parts/Cover.svelte';

let part: Record<string, unknown> | undefined;
afterEach(() => part && void unmount(part));
const open = (props: { src: string; cors?: boolean }) => {
  part = mount(Cover, { target: document.body, props: { title: 'Low Tide', ...props } });
  flushSync();
  const fail = () => {
    document.querySelector('img.cover')!.dispatchEvent(new Event('error'));
    flushSync();
  };
  return { fail, img: () => document.querySelector('img.cover'), letter: () => document.querySelector('.nocover')?.textContent };
};

it('tries every way there is, then shows the letter', () => {
  const c = open({ src: 'https://i.scdn.co/image/ab67616d0000b2731', cors: true });
  c.fail(); // (the way its colours are read)
  expect(c.img()).toBeTruthy();
  c.fail(); // (the plain way)
  expect(c.img()).toBeNull();
  expect(c.letter()).toBe('L');
});

it('asks for it again when there is a connection', () => {
  const c = open({ src: 'https://example.test/a.jpg' });
  c.fail();
  expect(c.letter()).toBe('L');
  window.dispatchEvent(new Event('online'));
  flushSync();
  expect(c.img()).toBeTruthy();
  expect(c.letter()).toBeUndefined();
});
