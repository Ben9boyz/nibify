// Ported from nibify-old (test/discs.test.ts: armAngle).
import { armAngle } from '../src/lib/discs';

describe('armAngle', () => {
  it('rests off the record when nothing is known to play', () => {
    expect(armAngle(null, false, 'lp')).toBe(0);
    expect(armAngle(null, false, '45')).toBe(0);
  });
  it('on an LP: down on the outer groove at 12°, the inner one at 30°', () => {
    expect(armAngle(0, true, 'lp')).toBe(12);
    expect(armAngle(1, true, 'lp')).toBe(30);
    expect(armAngle(0.5, false, 'lp')).toBe(21);
  });
  it('on a 45: the grooves lie further in, 28° to 36°', () => {
    expect(armAngle(0, true, '45')).toBe(28);
    expect(armAngle(1, true, '45')).toBe(36);
  });
  it('playing with the place not known: on the outer groove', () => {
    expect(armAngle(null, true, 'lp')).toBe(12);
  });
  it('never swings past the grooves', () => {
    expect(armAngle(2, true, 'lp')).toBe(30);
    expect(armAngle(-1, true, 'lp')).toBe(12);
  });
});
