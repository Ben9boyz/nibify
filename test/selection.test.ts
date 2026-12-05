import { describe, expect, it } from 'vitest'
import { Selection } from '../src/renderer/src/lib/selection'

const picked = (s: Selection) => [...s.indices].sort((a, b) => a - b)

describe('Selection', () => {
  it('a click picks one song', () => {
    const s = new Selection()
    s.click(2)
    s.click(4)
    expect(picked(s)).toEqual([4])
  })

  it('Ctrl / Cmd-click adds or takes away one', () => {
    const s = new Selection()
    s.click(1)
    s.click(3, { toggle: true })
    s.click(5, { toggle: true })
    s.click(3, { toggle: true })
    expect(picked(s)).toEqual([1, 5])
  })

  it('Shift-click picks everything from the last click to here, either way', () => {
    const s = new Selection()
    s.click(2)
    s.click(5, { range: true })
    expect(picked(s)).toEqual([2, 3, 4, 5])
    s.click(0, { range: true })
    expect(picked(s)).toEqual([0, 1, 2])
  })

  it('Ctrl + Shift adds a range to what is picked', () => {
    const s = new Selection()
    s.click(0)
    s.click(5, { toggle: true })
    s.click(7, { range: true, toggle: true })
    expect(picked(s)).toEqual([0, 5, 6, 7])
  })

  it('knows whether a song is picked, how many, and clears', () => {
    const s = new Selection()
    s.click(1)
    s.click(2, { toggle: true })
    expect(s.has(2)).toBe(true)
    expect(s.size).toBe(2)
    s.clear()
    expect(s.size).toBe(0)
  })

  it('a click on a song that is part of a bigger selection keeps the selection when asked (to drag them all)', () => {
    const s = new Selection()
    s.click(1)
    s.click(3, { range: true })
    s.press(2)
    expect(picked(s)).toEqual([1, 2, 3])
    s.press(6)
    expect(picked(s)).toEqual([6])
  })

  it('the picked songs, in list order', () => {
    const s = new Selection()
    s.click(4)
    s.click(1, { toggle: true })
    expect(s.pick(['a', 'b', 'c', 'd', 'e'])).toEqual(['b', 'e'])
  })
})
