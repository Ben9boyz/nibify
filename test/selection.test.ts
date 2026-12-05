import { describe, expect, it } from 'vitest'
import { Selection, entryKeys } from '../src/renderer/src/lib/selection'

const order = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const picked = (s: Selection) => order.filter((k) => s.has(k))

describe('Selection', () => {
  it('a click picks one song', () => {
    const s = new Selection()
    s.click('c', order)
    s.click('e', order)
    expect(picked(s)).toEqual(['e'])
  })

  it('Ctrl / Cmd-click adds or takes away one', () => {
    const s = new Selection()
    s.click('b', order)
    s.click('d', order, { toggle: true })
    s.click('f', order, { toggle: true })
    s.click('d', order, { toggle: true })
    expect(picked(s)).toEqual(['b', 'f'])
  })

  it('Shift-click picks everything from the last click to here, either way', () => {
    const s = new Selection()
    s.click('c', order)
    s.click('f', order, { range: true })
    expect(picked(s)).toEqual(['c', 'd', 'e', 'f'])
    s.click('a', order, { range: true })
    expect(picked(s)).toEqual(['a', 'b', 'c'])
  })

  it('Ctrl + Shift adds a range to what is picked', () => {
    const s = new Selection()
    s.click('a', order)
    s.click('f', order, { toggle: true })
    s.click('h', order, { range: true, toggle: true })
    expect(picked(s)).toEqual(['a', 'f', 'g', 'h'])
  })

  it('knows whether a song is picked, and clears', () => {
    const s = new Selection()
    s.click('b', order)
    s.click('c', order, { toggle: true })
    expect(s.has('c')).toBe(true)
    s.clear()
    expect(picked(s)).toEqual([])
  })

  it('a press on a song that is part of a bigger selection keeps the selection (to drag them all)', () => {
    const s = new Selection()
    s.click('b', order)
    s.click('d', order, { range: true })
    s.press('c', order)
    expect(picked(s)).toEqual(['b', 'c', 'd'])
    s.press('g', order)
    expect(picked(s)).toEqual(['g'])
  })

  it('the picked items, in list order', () => {
    const s = new Selection()
    s.click('e', order)
    s.click('b', order, { toggle: true })
    expect(s.pick(['a', 'b', 'c', 'd', 'e'], (x) => x)).toEqual(['b', 'e'])
  })

  it('follows the songs, not their places: after a move the same songs stay picked', () => {
    const s = new Selection()
    s.click('b', order)
    s.click('c', order, { toggle: true })
    const moved = ['c', 'a', 'd', 'b']
    expect(s.pick(moved, (x) => x)).toEqual(['c', 'b'])
  })

  it('a song taken out of the list is no longer picked, and a Shift run from it starts over', () => {
    const s = new Selection()
    s.click('b', order)
    s.click('d', order, { toggle: true })
    const after = ['a', 'c', 'e', 'f'] // (b and d taken out)
    expect(s.pick(after, (x) => x)).toEqual([])
    s.click('e', after, { range: true })
    expect(s.pick(after, (x) => x)).toEqual(['e'])
  })
})

describe('entryKeys', () => {
  it('tells copies of the same song apart, and keeps a lone song its own key wherever it is', () => {
    expect(entryKeys(['x', 'y', 'x', 'x'])).toEqual(['x', 'y', 'x#2', 'x#3'])
    expect(entryKeys(['y', 'x'])).toEqual(['y', 'x'])
  })
})
