import { clock } from '../src/lib/format';

it('clock', () => {
  expect(clock(187000)).toBe('3:07');
  expect(clock(0)).toBe('0:00');
  expect(clock(-5)).toBe('0:00');
});
