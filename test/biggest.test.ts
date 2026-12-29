import { expect, it } from 'vitest';
import { biggest } from '../src/spotify/spicetify';

it('the largest copy of a picture, however its size is told', () => {
  expect(biggest([{ url: 'a', width: 64 }, { url: 'b', width: 640 }, { url: 'c', width: 300 }])).toBe('b');
  expect(biggest([{ url: 's', label: 'small' }, { url: 'm', label: 'standard' }, { url: 'x', label: 'xlarge' }, { url: 'l', label: 'large' }])).toBe('x');
  expect(biggest([{ url: 'only' }, { url: 'other' }])).toBe('only');
  expect(biggest([])).toBeNull();
  expect(biggest(undefined)).toBeNull();
});
