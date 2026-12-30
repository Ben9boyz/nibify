// A song's name set large in full screen (lib/title.ts).
import { byLine, sameName, sizeOf, titleOf } from '../src/lib/title';

describe('a large title', () => {
  it('leaves its guests to the line under it, and what is hung on it small', () => {
    expect(titleOf('We Deserve To Shine (feat. Estelle, Charlene Yi & AJ Michalka)')).toEqual({ name: 'We Deserve To Shine', hung: '', guests: 'Estelle, Charlene Yi & AJ Michalka' });
    expect(titleOf('I Could Never Be (Ready) [feat. Tom Scharpling]').name).toBe('I Could Never Be (Ready)');
    expect(titleOf('Love Like You (feat. Rebecca Sugar) - End Credits Version')).toEqual({ name: 'Love Like You', hung: 'End Credits Version', guests: 'Rebecca Sugar' });
    expect(titleOf('Mayonaise - 2011 Remaster')).toEqual({ name: 'Mayonaise', hung: '2011 Remaster', guests: '' });
  });
  it('leaves a name alone that only looks like it', () => {
    for (const n of ['Norwegian Wood (This Bird Has Flown)', 'Dancing with Myself', 'Sun - Moon', 'Defeated', '(with you)', 'Live']) expect(titleOf(n).name).toBe(n);
  });
  it('sets a long one smaller, never tiny', () => {
    expect(sizeOf('Blur')).toBe(1);
    expect(sizeOf('x'.repeat(60))).toBeCloseTo(0.671, 2);
    expect(sizeOf('x'.repeat(400))).toBe(0.52);
    // (a drop-down's wider)
    expect(sizeOf('x'.repeat(40), 48)).toBe(1);
  });
  it('names three and how many more, and a guest only the name tells of', () => {
    expect(byLine(['A', 'B'], 'B')).toBe('A, B');
    expect(byLine(['A', 'B', 'C', 'D', 'E'], '')).toBe('A, B, C and 2 more');
    expect(byLine(['Steven Universe'], 'Tom Scharpling')).toBe('Steven Universe feat. Tom Scharpling');
    expect(sameName('We Deserve To Shine (feat. Estelle)', 'We Deserve to Shine')).toBe(true);
  });
});
