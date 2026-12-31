import { describe, expect, it } from 'vitest';
import { merge, same } from '../src/lib/merge';

describe('two computers’ versions of one thing', () => {
  it('takes what only one of them changed', () => {
    expect(merge({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 })).toEqual({ a: 2, b: 3 });
    expect(merge([1, 2], [1, 2], [2])).toEqual([2]);
    expect(merge([1, 2], [2, 1], [1, 2])).toEqual([2, 1]);
  });
  it('keeps what each added and drops what either took away', () => {
    expect(merge(['a', 'b', 'c'], ['a', 'c', 'mine'], ['b', 'c', 'theirs'])).toEqual(['c', 'theirs', 'mine']);
    expect(merge({ a: 1, b: 1 }, { b: 1 }, { a: 1, b: 2 })).toEqual({ b: 2 });
  });
  it('loses nothing the first time they meet', () => {
    expect(merge(undefined, ['a', 'b'], ['b', 'c'])).toEqual(['b', 'c', 'a']);
    expect(merge(undefined, { look: 'tide', mine: 1 }, { look: 'aurora' })).toEqual({ look: 'aurora', mine: 1 });
  });
  it('knows a theme of one’s own by its id', () => {
    const was = [{ id: '1', name: 'A', blur: 1 }];
    expect(merge(was, [{ id: '1', name: 'B', blur: 1 }], [{ id: '1', name: 'A', blur: 9 }, { id: '2', name: 'C', blur: 0 }])).toEqual([{ id: '1', name: 'B', blur: 9 }, { id: '2', name: 'C', blur: 0 }]);
  });
  it('is this computer’s when both changed the same', () => {
    expect(merge({ a: 1 }, { a: 2 }, { a: 3 })).toEqual({ a: 2 });
    expect(same({ a: undefined, b: [1, { c: 2 }] }, { b: [1, { c: 2 }] })).toBe(true);
  });
});
