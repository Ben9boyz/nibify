// Ported from nibify-old (test/lock.test.ts) for #7, less niben's parts (reconcile, per-account keys), plus the
// rules this computer holds the lock by (hold, step).
import { seen, videoOf, DEFAULTS, MAX_LOCK_S, chipChoice, chipText, denyText, heldText, lockStatus, hold, isOn, lockKind, lockLeft, lockSeconds, msFrom, readLock, startedText, step, writeLock, type Lock } from '../src/lib/lock'

const MIN = 60_000
const store = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

describe('the start question: defaults (the draft\'s DEF)', () => {
  it('an album: in order, locked for the whole album; a mix: shuffled, no lock', () => {
    expect(DEFAULTS.album).toEqual({ order: 'inorder', lock: 'album', mins: 30, skip: false })
    expect(DEFAULTS.playlist).toEqual({ order: 'shuffle', lock: 'off', mins: 30, skip: false })
  })
})

describe("lockSeconds: the lock length sent with niben's spotify_play", () => {
  it('no lock: 0 (niben would otherwise lock every play for its own default, 10 minutes)', () => {
    expect(lockSeconds({ lock: 'off', mins: 30 }, 'album', 40 * MIN)).toBe(0)
  })
  it('for a while: the minutes chosen', () => {
    expect(lockSeconds({ lock: 'time', mins: 45 }, 'album', 40 * MIN)).toBe(45 * 60)
    expect(lockSeconds({ lock: 'time', mins: 15 }, 'playlist', 40 * MIN)).toBe(15 * 60)
  })
  it('a whole album: its length and ten minutes more (niben lifts it itself once the album has been heard to the end)', () => {
    expect(lockSeconds({ lock: 'album', mins: 30 }, 'album', 40 * MIN + 500)).toBe(40 * 60 + 1 + 600)
  })
  it('a whole CD: exactly its length (niben only lifts a lock early for an album)', () => {
    expect(lockSeconds({ lock: 'album', mins: 30 }, 'playlist', 50 * MIN)).toBe(50 * 60)
  })
  it('never more than niben takes (three hours), and three hours when the length is unknown', () => {
    expect(lockSeconds({ lock: 'album', mins: 30 }, 'album', 5 * 60 * MIN)).toBe(MAX_LOCK_S)
    expect(lockSeconds({ lock: 'album', mins: 30 }, 'playlist', 0)).toBe(MAX_LOCK_S)
    expect(MAX_LOCK_S).toBe(3 * 3600)
  })
})

describe('msFrom: a whole-record lock covers the record from the song it starts at', () => {
  const list = [{ uri: 'a', ms: 100 }, { uri: 'b', ms: 200 }, { uri: 'c', ms: 300 }]
  it('from that song on; from the start without one', () => {
    expect(msFrom(list, 'b')).toBe(500)
    expect(msFrom(list)).toBe(600)
    expect(msFrom(list, 'zz')).toBe(600)
  })
})

describe('lockKind', () => {
  it('a record, a CD, or a while; none for no lock', () => {
    expect(lockKind('album', 'album')).toBe('record')
    expect(lockKind('album', 'playlist')).toBe('CD')
    expect(lockKind('time', 'album')).toBe('time')
    expect(lockKind('off', 'playlist')).toBeNull()
  })
})

describe('what the lock chip, the deny note and the start say (the draft\'s words)', () => {
  const at = 1_000_000
  const record: Lock = { endsAt: at + 20 * MIN, kind: 'record', uri: 'spotify:album:blue' }
  const cd: Lock = { endsAt: at + 20 * MIN, kind: 'CD', uri: 'spotify:playlist:x' }
  const timed: Lock = { endsAt: at + 12 * MIN + 3000, kind: 'time', uri: null }
  it('isOn: until it ends', () => {
    expect(isOn(record, at)).toBe(true)
    expect(isOn(record, at + 20 * MIN)).toBe(false)
    expect(isOn(null, at)).toBe(false)
  })
  it('the chip', () => {
    expect(chipText(null, at)).toBe('No lock')
    expect(chipText(record, at)).toBe('Locked to the end')
    expect(chipText(cd, at)).toBe('Locked to the end')
    expect(chipText(timed, at)).toBe('Locked · 12:03')
    expect(chipText(timed, timed.endsAt + 1)).toBe('No lock')
  })
  it('a refused skip or switch', () => {
    expect(denyText(record)).toBe('Locked. No skipping until the record ends. You can still queue things.')
    expect(denyText(cd)).toBe('Locked. No skipping until the CD ends. You can still queue things.')
    expect(denyText(timed)).toBe('Locked. No skipping until the time is up. You can still queue things.')
    expect(denyText(null)).toBe('Locked. No skipping until the time is up. You can still queue things.')
    expect(denyText({ ...record, skip: true })).toBe('Locked. Nothing else plays until the record ends. You can still skip inside it and queue things.')
  })
  it('"You\'re locked in": how long it holds', () => {
    expect(heldText(record, at)).toBe('Until the record ends.')
    expect(heldText(cd, at)).toBe('Until the CD ends.')
    expect(heldText(timed, at)).toBe('For another 12:03.')
    // (the bottom bar's lock, pressed while it holds: how long, and what it allows)
    expect(lockStatus(record, at)).toBe('Locked until the record ends. No skipping. You can still queue things.')
    expect(lockStatus({ ...timed, skip: true }, at)).toBe('Locked for another 12:03. Nothing else plays. You can still skip inside it and queue things.')
  })
  it('the note when a locked record starts: from what niben says it locked, never more', () => {
    expect(startedText('Blue', 'record', 30 * MIN)).toBe('Blue. Locked to the end.')
    expect(startedText('Blue', 'time', 45 * MIN - 800)).toBe('Blue. Locked for 45 min.')
    expect(startedText('Blue', 'time', 0)).toBeNull()
    expect(startedText('Blue', 'CD', 0)).toBeNull()
    expect(startedText('Blue', null, 30 * MIN)).toBeNull()
  })
})

describe('the lock is remembered, so a relaunch still holds to it', () => {
  it('kept and read back', () => {
    const s = store()
    const l: Lock = { endsAt: 5, kind: 'record', uri: 'spotify:album:x' }
    writeLock(s, l)
    expect(readLock(s)).toEqual(l)
    writeLock(s, null)
    expect(readLock(s)).toBeNull()
  })
  it('junk or no storage: none', () => {
    const s = store()
    s.setItem('nibify:lock', '{"endsAt":"soon"}')
    expect(readLock(s)).toBeNull()
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') }, removeItem: () => { throw new Error('no') } }
    expect(readLock(broken)).toBeNull()
    expect(() => writeLock(broken, null)).not.toThrow()
  })
})

describe("the lock chip's question", () => {
  it('starts on a lock, never on no lock (its "Lock it" would do nothing)', () => {
    expect(chipChoice({ order: 'inorder', lock: 'off', mins: 30, skip: false })).toEqual({ order: 'inorder', lock: 'album', mins: 30, skip: false })
    expect(chipChoice(DEFAULTS.playlist).lock).toBe('album')
    expect(chipChoice({ order: 'shuffle', lock: 'time', mins: 45, skip: true })).toEqual({ order: 'shuffle', lock: 'time', mins: 45, skip: true })
  })
  it('leaves the remembered choice as it was', () => {
    const last = { order: 'inorder' as const, lock: 'off' as const, mins: 15 as const, skip: false }
    chipChoice(last)
    expect(last.lock).toBe('off')
  })
})

describe('hold: the music moved, does the lock let it', () => {
  const songs = ['a', 'b', 'c']
  const here = (uri: string | null) => ({ uri, here: true })
  it('a song of the record: yes', () => {
    expect(hold(songs, here('b'), { uri: 'a', positionMs: 1000, durationMs: 9000 })).toEqual({ do: 'none' })
  })
  it('something else, started on this computer: back to the record, at the song and the place it left', () => {
    expect(hold(songs, here('zz'), { uri: 'b', positionMs: 4000, durationMs: 90000 })).toEqual({ do: 'back', uri: 'b', ms: 4000 })
    expect(hold(songs, here('zz'), null)).toEqual({ do: 'back', uri: 'a', ms: 0 })
  })
  it('after a song heard to its end (a queued song came next): on to the next song of the record', () => {
    expect(hold(songs, here('zz'), { uri: 'a', positionMs: 8500, durationMs: 9000 })).toEqual({ do: 'back', uri: 'b', ms: 0 })
  })
  it('after the last song, heard to its end: the record is over', () => {
    expect(hold(songs, here('zz'), { uri: 'c', positionMs: 8000, durationMs: 9000 })).toEqual({ do: 'end' })
    expect(hold(songs, here('zz'), { uri: 'c', positionMs: 1000, durationMs: 9000 })).toEqual({ do: 'back', uri: 'c', ms: 1000 })
  })
  describe('the last song heard to its end: the record is over, whatever Spotify does next', () => {
    const heardLast = { uri: 'c', positionMs: 8000, durationMs: 9000 }
    it('repeat on: the record starts again from its first song', () => {
      expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, heardLast)).toEqual({ do: 'end' })
      expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, heardLast, false)).toEqual({ do: 'end' })
    })
    it('the last song starts over (repeat one), or Spotify stops on it, back at its start', () => {
      expect(hold(songs, { uri: 'c', here: true, positionMs: 0 }, heardLast)).toEqual({ do: 'end' })
    })
    it('Spotify stops: nothing plays', () => {
      expect(hold(songs, here(null), heardLast)).toEqual({ do: 'end' })
    })
    it('the music goes on elsewhere after it (a phone): over too', () => {
      expect(hold(songs, { uri: 'zz', here: false }, heardLast)).toEqual({ do: 'end' })
    })
    it('the last song still playing, near its end: not yet', () => {
      expect(hold(songs, { uri: 'c', here: true, positionMs: 8500 }, heardLast)).toEqual({ do: 'none' })
    })
  })
  describe('the last look was long before the end (Spotify slows the tick while its window is hidden)', () => {
    const seenEarly = { uri: 'c', positionMs: 1000, durationMs: 90000, seenAt: 0, playing: true }
    it('playing since: heard out by the time the record starts again, so it is over', () => {
      expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, seenEarly, true, 90_000)).toEqual({ do: 'end' })
      expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, seenEarly, false, 90_000)).toEqual({ do: 'end' })
      expect(hold(songs, here('zz'), seenEarly, true, 90_000)).toEqual({ do: 'end' })
    })
    it('paused when seen: it stayed there, so no end', () => {
      expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, { ...seenEarly, playing: false }, false, 90_000)).toEqual({ do: 'back', uri: 'c', ms: 1000 })
    })
    it('too soon for the song to be over: a skip, back to where it was seen', () => {
      expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, seenEarly, false, 30_000)).toEqual({ do: 'back', uri: 'c', ms: 1000 })
    })
  })
  it('a song heard out, then Spotify back at the first song (its last playable song isn\'t the album\'s last): over', () => {
    expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, { uri: 'b', positionMs: 8500, durationMs: 9000 }, false)).toEqual({ do: 'end' })
  })
  it('after the last song heard out, a stray with no song after it: over, not the record again from its start', () => {
    expect(hold(['a', 'b'], here('zz'), { uri: 'b', positionMs: 1000, durationMs: 9000, seenAt: 0, playing: true }, true, 8500)).toEqual({ do: 'end' })
  })
  it('the last song not heard out, and the record starts again: no end (a skip)', () => {
    expect(hold(songs, { uri: 'a', here: true, positionMs: 0 }, { uri: 'c', positionMs: 1000, durationMs: 9000 }, false)).toEqual({ do: 'back', uri: 'c', ms: 1000 })
  })
  it('another device (a phone), or nothing playing: let be', () => {
    expect(hold(songs, { uri: 'zz', here: false }, { uri: 'b', positionMs: 0, durationMs: 9000 })).toEqual({ do: 'none' })
    expect(hold(songs, here(null), null)).toEqual({ do: 'none' })
  })
})

describe('hold, with skipping not allowed', () => {
  const songs = ['a', 'b', 'c']
  it('another song of the record before this one was heard out: back to it, where it was', () => {
    expect(hold(songs, { uri: 'c', here: true }, { uri: 'a', positionMs: 2000, durationMs: 90000 }, false)).toEqual({ do: 'back', uri: 'a', ms: 2000 })
  })
  it('the next song after this one was heard out: on it goes', () => {
    expect(hold(songs, { uri: 'b', here: true }, { uri: 'a', positionMs: 88000, durationMs: 90000 }, false)).toEqual({ do: 'none' })
  })
  it('skipping allowed: any song of the record', () => {
    expect(hold(songs, { uri: 'c', here: true }, { uri: 'a', positionMs: 2000, durationMs: 90000 }, true)).toEqual({ do: 'none' })
  })
  it("Spotify's crossfade (up to 12 s) starts the next song early: on it goes, not back for ever", () => {
    expect(hold(songs, { uri: 'b', here: true, positionMs: 0 }, { uri: 'a', positionMs: 78000, durationMs: 90000 }, false)).toEqual({ do: 'none' })
  })
  it('the song after next, a crossfade early: still a skip', () => {
    expect(hold(songs, { uri: 'c', here: true, positionMs: 0 }, { uri: 'a', positionMs: 78000, durationMs: 90000 }, false)).toEqual({ do: 'back', uri: 'a', ms: 78000 })
  })
})

describe('seen: the song the lock last saw playing', () => {
  const songs = ['a', 'b', 'c']
  const nearEnd = { uri: 'a', positionMs: 150000, durationMs: 160000, seenAt: 0, playing: true }
  it('a new look replaces the last', () => {
    expect(seen(nearEnd, { uri: 'a', positionMs: 151000, durationMs: 160000, seenAt: 1000, playing: true })).toEqual({ uri: 'a', positionMs: 151000, durationMs: 160000, seenAt: 1000, playing: true })
    expect(seen(null, nearEnd)).toEqual(nearEnd)
  })
  it("at a crossfade Spotify tells of the old song back at its start for a moment: kept as it was (the owner's loop)", () => {
    const glitch = { uri: 'a', positionMs: 39, durationMs: 160000, seenAt: 1000, playing: true }
    const kept = seen(nearEnd, glitch)
    expect(kept).toEqual(nearEnd)
    // a second later the next song: on it goes, not back to the old one's start
    expect(hold(songs, { uri: 'b', here: true, positionMs: 1015 }, kept, false, 2000)).toEqual({ do: 'none' })
  })
  it('the song really started again (it stays at its start): believed after a few seconds', () => {
    expect(seen(nearEnd, { uri: 'a', positionMs: 5000, durationMs: 160000, seenAt: 6000, playing: true }).positionMs).toBe(5000)
  })
  it('back at the start from early in the song: believed', () => {
    expect(seen({ ...nearEnd, positionMs: 20000 }, { uri: 'a', positionMs: 39, durationMs: 160000, seenAt: 1000, playing: true }).positionMs).toBe(39)
  })
})

describe('videoOf: the music video of a song of the record counts as that song', () => {
  const record = [
    { uri: 'spotify:track:a', name: 'Opening' },
    { uri: 'spotify:track:b', name: 'Second Song' },
  ]
  it("Spotify's link from the song to its video", () => {
    const links = new Map([['spotify:track:b', 'spotify:track:vid1']])
    expect(videoOf(record, { uri: 'spotify:track:vid1', name: 'whatever' }, links)).toBe('spotify:track:b')
  })
  it('a video by the same name as a song of the record', () => {
    expect(videoOf(record, { uri: 'spotify:track:v', name: 'Second Song (Official Video)', isVideo: true }, new Map())).toBe('spotify:track:b')
    expect(videoOf(record, { uri: 'spotify:track:v', name: 'second song', isVideo: true }, new Map())).toBe('spotify:track:b')
  })
  it('a song of the record itself, or anything else: no', () => {
    expect(videoOf(record, { uri: 'spotify:track:a', name: 'Opening', isVideo: true }, new Map())).toBeNull()
    expect(videoOf(record, { uri: 'spotify:track:x', name: 'Second Song' }, new Map())).toBeNull()
    expect(videoOf(record, { uri: 'spotify:track:x', name: 'Something Else', isVideo: true }, new Map())).toBeNull()
  })
})

describe('step: next and previous stay inside the record', () => {
  const songs = ['a', 'b', 'c']
  it('next: the next song of the record; on the last, the record is over', () => {
    expect(step(songs, 'a', 0, 'next')).toEqual({ do: 'play', uri: 'b' })
    expect(step(songs, 'c', 0, 'next')).toEqual({ do: 'end' })
    expect(step(songs, 'zz', 0, 'next')).toEqual({ do: 'play', uri: 'a' })
  })
  it('previous: the song before; on the first, or a few seconds in, this one again', () => {
    expect(step(songs, 'b', 1000, 'previous')).toEqual({ do: 'play', uri: 'a' })
    expect(step(songs, 'b', 5000, 'previous')).toEqual({ do: 'restart' })
    expect(step(songs, 'a', 0, 'previous')).toEqual({ do: 'restart' })
    expect(step(songs, 'zz', 0, 'previous')).toEqual({ do: 'play', uri: 'a' })
  })
})

it('says how much of a lock is left, for the ring round the bar\'s lock', () => {
  const lock = { from: 1000, endsAt: 2000, kind: 'time' as const, uri: null };
  expect([lockLeft(lock, 1000), lockLeft(lock, 1750), lockLeft(lock, 3000)]).toEqual([1, 0.25, 0]);
  expect(lockLeft({ ...lock, from: undefined }, 1500)).toBe(1); // (kept from before it was noted)
});
