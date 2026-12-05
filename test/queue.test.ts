import { describe, expect, it } from 'vitest'
import { Queue, SENT_FORGOTTEN_MS } from '../src/renderer/src/lib/queue'
import type { QueueItem } from '@shared/types'

const song = (n: number): QueueItem => ({ uri: `spotify:track:song${String(n).padStart(8, '0')}`, name: `Song ${n}`, artist: 'A', ms: 180000, image: null, albumUri: 'spotify:album:x' })
const names = (q: Queue) => q.items.map((i) => i.name.replace('Song ', ''))
const T0 = 1_000_000

describe('Queue', () => {
  it('adds songs at the end, and "play next" puts them in front', () => {
    const q = new Queue()
    q.add([song(1), song(2)])
    q.playNext([song(9)])
    expect(names(q)).toEqual(['9', '1', '2'])
  })

  it('moves a song by drag, and removes and clears', () => {
    const q = new Queue()
    q.add([song(1), song(2), song(3), song(4)])
    q.move(3, 0)
    expect(names(q)).toEqual(['4', '1', '2', '3'])
    q.remove(1)
    expect(names(q)).toEqual(['4', '2', '3'])
    q.clear()
    expect(names(q)).toEqual([])
  })

  it('the same song can be queued twice, each copy its own entry', () => {
    const q = new Queue()
    q.add([song(1), song(1)])
    expect(new Set(q.items.map((i) => i.key)).size).toBe(2)
  })

  describe('handing songs to Spotify', () => {
    it('hands over the first song once; while that is under way, nothing else goes', () => {
      const q = new Queue()
      q.add([song(1), song(2)])
      expect(q.nextToSend()?.name).toBe('Song 1')
      q.sent = { uri: song(1).uri, after: song(7).uri, at: T0 }
      expect(q.nextToSend()).toBeNull()
    })

    it('the song on its way is fixed: it cannot be moved, removed, cleared or jumped ahead of', () => {
      const q = new Queue()
      q.add([song(1), song(2), song(3)])
      q.sent = { uri: song(1).uri, after: null, at: T0 }
      expect(q.isFixed(0)).toBe(true)
      q.move(0, 2)
      q.move(2, 0)
      q.remove(0)
      expect(names(q)).toEqual(['1', '3', '2'])
      q.playNext([song(9)])
      expect(names(q)).toEqual(['1', '9', '3', '2'])
      q.clear()
      expect(names(q)).toEqual(['1'])
    })

    it('the songs still waiting: everything after the one on its way', () => {
      const q = new Queue()
      q.add([song(1), song(2), song(3)])
      expect(q.waiting().map((i) => i.name)).toEqual(['Song 1', 'Song 2', 'Song 3'])
      q.sent = { uri: song(1).uri, after: null, at: T0 }
      expect(q.waiting().map((i) => i.name)).toEqual(['Song 2', 'Song 3'])
    })

    it('a sent song arrives when it plays and is not the song that played when it was sent', () => {
      const q = new Queue()
      q.add([song(1), song(2)])
      q.sent = { uri: song(1).uri, after: song(7).uri, at: T0 }
      expect(q.observe(song(7).uri, 175_000, T0 + 1000)).toBe(false)
      expect(q.observe(song(1).uri, 400, T0 + 6000)).toBe(true)
      expect(names(q)).toEqual(['2'])
      expect(q.sent).toBeNull()
    })

    it('the same song twice in a row: the second copy arrives once the first has started over', () => {
      const q = new Queue()
      q.add([song(1), song(1), song(2)])
      // song 1 (first copy) is playing; the second copy was sent near its end
      q.items = q.items.slice(1)
      q.sent = { uri: song(1).uri, after: song(1).uri, at: T0 }
      expect(q.observe(song(1).uri, 178_000, T0 + 1000)).toBe(false) // still the first copy, near its end
      expect(q.observe(song(1).uri, 1_000, T0 + 5000)).toBe(true) // started again: that's the second copy
      expect(names(q)).toEqual(['2'])
    })

    it("a hand-off that never arrives is let go after a while, so the queue doesn't freeze", () => {
      const q = new Queue()
      q.add([song(1)])
      q.sent = { uri: song(1).uri, after: song(7).uri, at: T0 }
      expect(q.observe(song(7).uri, 1000, T0 + SENT_FORGOTTEN_MS + 1)).toBe(true)
      expect(q.sent).toBeNull()
      expect(names(q)).toEqual(['1'])
    })

    it('a song that was never sent stays queued even if the album plays the same song', () => {
      const q = new Queue()
      q.add([song(1)])
      expect(q.observe(song(1).uri, 1000, T0)).toBe(false)
      expect(names(q)).toEqual(['1'])
    })
  })

  it('jumping: nothing changes until the song is safely sent, then the ones before it go', () => {
    const q = new Queue()
    q.add([song(1), song(2), song(3)])
    expect(q.canJump(2)).toBe(true)
    q.jumped(q.items[2]!.key, { uri: song(3).uri, after: song(7).uri, at: T0 })
    expect(names(q)).toEqual(['3'])
    expect(q.isFixed(0)).toBe(true)
  })

  it('no jumping while a song is already on its way', () => {
    const q = new Queue()
    q.add([song(1), song(2)])
    q.sent = { uri: song(1).uri, after: null, at: T0 }
    expect(q.canJump(1)).toBe(false)
  })

  it('restores from the server, with a recent hand-off (so it is never sent twice) but not a stale one', () => {
    const fresh = Queue.restore([song(1), song(2)], { uri: song(1).uri, after: null, at: T0 }, T0 + 60_000)
    expect(names(fresh)).toEqual(['1', '2'])
    expect(fresh.isFixed(0)).toBe(true)
    const stale = Queue.restore([song(1)], { uri: song(1).uri, after: null, at: T0 }, T0 + SENT_FORGOTTEN_MS + 1)
    expect(stale.sent).toBeNull()
    expect(Queue.restore('nonsense' as unknown as QueueItem[], 'x', T0).items).toEqual([])
  })

  it('reset empties everything', () => {
    const q = new Queue()
    q.add([song(1)])
    q.sent = { uri: song(1).uri, after: null, at: T0 }
    q.reset()
    expect(q.items).toEqual([])
    expect(q.sent).toBeNull()
  })
})
