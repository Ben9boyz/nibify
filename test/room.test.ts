import { describe, expect, it } from 'vitest'
import { readMode, writeMode } from '../src/renderer/src/lib/room'

const store = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('listening mode, per account', () => {
  it('is Free until set, and kept for that account only', () => {
    const s = store()
    expect(readMode(s, 'kari')).toBe('free')
    writeMode(s, 'kari', 'intentional')
    expect(readMode(s, 'kari')).toBe('intentional')
    expect(readMode(s, 'ola')).toBe('free')
    expect(readMode(s, null)).toBe('free')
  })
  it('no storage: Free', () => {
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') } }
    expect(readMode(broken, 'kari')).toBe('free')
    expect(() => writeMode(broken, 'kari', 'intentional')).not.toThrow()
  })
})
