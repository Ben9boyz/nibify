import { describe, expect, it } from 'vitest'
import { Queue, type QueueItem } from '../src/renderer/src/lib/queue'

const song = (n: number): QueueItem => ({ uri: `spotify:track:song${String(n).padStart(8, '0')}`, name: `Song ${n}`, artist: 'A', ms: 180000, image: null, albumUri: 'spotify:album:x' })
const names = (q: Queue) => q.items.map((i) => i.name.replace('Song ', ''))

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

  it('the same song can be queued twice, and each copy is its own entry', () => {
    const q = new Queue()
    q.add([song(1), song(1)])
    expect(new Set(q.items.map((i) => i.key)).size).toBe(2)
  })

  describe('handing songs to Spotify', () => {
    it('hands over the first song once, near the end of the current one', () => {
      const q = new Queue()
      q.add([song(1), song(2)])
      expect(q.handOff()?.name).toBe('Song 1')
      expect(q.handOff()).toBeNull() // (already on its way)
      expect(q.handed?.name).toBe('Song 1')
    })

    it('the song on its way is fixed: it cannot be moved, removed, or jumped ahead of', () => {
      const q = new Queue()
      q.add([song(1), song(2), song(3)])
      q.handOff()
      q.move(0, 2)
      q.move(2, 0)
      q.remove(0)
      expect(names(q)).toEqual(['1', '3', '2'])
      q.playNext([song(9)])
      expect(names(q)).toEqual(['1', '9', '3', '2'])
      q.clear()
      expect(names(q)).toEqual(['1'])
    })

    it('when Spotify starts the song, it leaves the queue', () => {
      const q = new Queue()
      q.add([song(1), song(2)])
      q.handOff()
      expect(q.started(song(1).uri)).toBe(true)
      expect(names(q)).toEqual(['2'])
      expect(q.handed).toBeNull()
    })

    it('a song that starts without being handed over leaves the queue too, if it was first', () => {
      const q = new Queue()
      q.add([song(1), song(2)])
      expect(q.started(song(1).uri)).toBe(true)
      expect(names(q)).toEqual(['2'])
    })

    it('other songs starting leave the queue alone', () => {
      const q = new Queue()
      q.add([song(1)])
      expect(q.started(song(5).uri)).toBe(false)
      expect(names(q)).toEqual(['1'])
    })
  })

  it('jumping to a song drops the ones before it and hands it over', () => {
    const q = new Queue()
    q.add([song(1), song(2), song(3)])
    expect(q.jumpTo(2)?.name).toBe('Song 3')
    expect(names(q)).toEqual(['3'])
    expect(q.handed?.name).toBe('Song 3')
  })

  it('no jumping while a song is already on its way', () => {
    const q = new Queue()
    q.add([song(1), song(2)])
    q.handOff()
    expect(q.jumpTo(1)).toBeNull()
    expect(names(q)).toEqual(['1', '2'])
  })

  it('survives a relaunch, without the hand-over (that Spotify session is gone)', () => {
    const q = new Queue()
    q.add([song(1), song(2)])
    q.handOff()
    const again = Queue.restore(JSON.parse(JSON.stringify(q.snapshot())))
    expect(names(again)).toEqual(['1', '2'])
    expect(again.handed).toBeNull()
    expect(Queue.restore({ items: 'x' }).items).toEqual([])
  })
})
