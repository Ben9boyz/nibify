import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fileStore, type Cipher } from '../src/main/vault'

const rot: Cipher = {
  isAvailable: () => true,
  encrypt: (s) => Buffer.from([...Buffer.from(s, 'utf8')].map((b) => (b + 1) & 255)),
  decrypt: (b) => Buffer.from([...b].map((x) => (x + 255) & 255)).toString('utf8'),
}
const none: Cipher = { isAvailable: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => '' }
const dir = () => mkdtempSync(join(tmpdir(), 'nibify-vault-'))
const session = { cookies: { niben_admin: 'sid1' }, credentials: { username: 'kari', password: 'kari-pw' }, room: 2 }

describe('fileStore', () => {
  it('keeps the session across instances (an app restart)', () => {
    const d = dir()
    fileStore(d, rot).save(session)
    expect(fileStore(d, rot).load()).toEqual(session)
  })

  it('never writes the password in the clear', () => {
    const d = dir()
    fileStore(d, rot).save(session)
    expect(readFileSync(join(d, 'session.bin')).toString('utf8')).not.toContain('kari-pw')
  })

  it('without OS encryption it keeps only the cookie, and says it cannot keep secrets', () => {
    const d = dir()
    const store = fileStore(d, none)
    expect(store.canKeepSecrets).toBe(false)
    store.save(session)
    expect(fileStore(d, none).load()).toEqual({ cookies: { niben_admin: 'sid1' }, credentials: null, room: 2 })
  })

  it('starts empty, and clear() forgets everything', () => {
    const d = dir()
    const store = fileStore(d, rot)
    expect(store.load()).toBeNull()
    store.save(session)
    store.clear()
    expect(fileStore(d, rot).load()).toBeNull()
  })

  it('treats a damaged file as no session instead of crashing', () => {
    const d = dir()
    writeFileSync(join(d, 'session.bin'), 'garbage')
    expect(fileStore(d, rot).load()).toBeNull()
  })
})
