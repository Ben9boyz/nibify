import { describe, expect, it } from 'vitest'
import { History, isPassing, shelfOf, type View } from '../src/renderer/src/lib/nav'

const records: View = { kind: 'records' }
const album = (id: string): View => ({ kind: 'album', id })

describe('History', () => {
  it('starts on Records', () => {
    const h = new History()
    expect(h.current).toEqual(records)
    expect(h.canBack).toBe(false)
    expect(h.canForward).toBe(false)
  })

  it('walks back and forward like a browser', () => {
    const h = new History()
    h.go(album('a1'))
    h.go(album('a2'))
    expect(h.back()).toEqual(album('a1'))
    expect(h.back()).toEqual(records)
    expect(h.canBack).toBe(false)
    expect(h.forward()).toEqual(album('a1'))
    expect(h.current).toEqual(album('a1'))
  })

  it('going somewhere new drops the forward trail', () => {
    const h = new History()
    h.go(album('a1'))
    h.back()
    h.go(album('a2'))
    expect(h.canForward).toBe(false)
  })

  it('going to where you already are does not add a step', () => {
    const h = new History()
    h.go(album('a1'))
    h.go(album('a1'))
    h.back()
    expect(h.current).toEqual(records)
  })

  it('survives a relaunch through a snapshot', () => {
    const h = new History()
    h.go(album('a1'))
    h.go(album('a2'))
    h.back()
    const again = History.restore(JSON.parse(JSON.stringify(h.snapshot())))
    expect(again.current).toEqual(album('a1'))
    expect(again.forward()).toEqual(album('a2'))
  })

  it('a damaged snapshot starts fresh on Records', () => {
    expect(History.restore({ stack: 'nope' }).current).toEqual(records)
    expect(History.restore(null).current).toEqual(records)
    expect(History.restore({ stack: [{ kind: 'bogus' }], at: 0 }).current).toEqual(records)
  })

  it('keeps the history from growing without end', () => {
    const h = new History()
    for (let i = 0; i < 500; i++) h.go(album(`a${i}`))
    expect(h.snapshot().stack.length).toBeLessThanOrEqual(100)
    expect(h.current).toEqual(album('a499'))
  })

  it('search is a place in the trail (typing more stays on it), and is restored after a relaunch', () => {
    const h = new History()
    h.go({ kind: 'search' })
    h.go({ kind: 'search' })
    h.go(album('a1'))
    expect(h.back()).toEqual({ kind: 'search' })
    expect(History.restore(h.snapshot()).current).toEqual({ kind: 'search' })
  })
})

describe('the end page', () => {
  it('is kept in the history like any view, and sits on Records', () => {
    const h = History.restore({ stack: [{ kind: 'records' }, { kind: 'end' }], at: 1 })
    expect(h.current).toEqual({ kind: 'end' })
    expect(shelfOf({ kind: 'end' })).toBe('records')
  })
  it('is a moment, like the listening view: not reopened at launch', () => {
    expect(isPassing({ kind: 'end' })).toBe(true)
    expect(isPassing({ kind: 'now' })).toBe(true)
    expect(isPassing({ kind: 'records' })).toBe(false)
  })
})
