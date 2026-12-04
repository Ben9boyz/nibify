// Where the niben session is kept between launches: one file in the app's data folder, encrypted with the
// OS (Electron's safeStorage: Keychain on Mac, DPAPI on Windows). Without OS encryption only the session
// cookie is kept, never the password.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SavedSession, SessionStore } from './niben'

/** The part of Electron's safeStorage the vault needs (so tests can pass their own). */
export interface Cipher {
  isAvailable(): boolean
  encrypt(plain: string): Buffer
  decrypt(data: Buffer): string
}

export function fileStore(dir: string, cipher: Cipher): SessionStore {
  const secure = cipher.isAvailable()
  const file = join(dir, secure ? 'session.bin' : 'session.json')
  return {
    canKeepSecrets: secure,
    load() {
      try {
        if (!existsSync(file)) return null
        const raw = readFileSync(file)
        const parsed = JSON.parse(secure ? cipher.decrypt(raw) : raw.toString('utf8')) as Partial<SavedSession>
        if (!parsed || typeof parsed.cookies !== 'object' || parsed.cookies === null) return null
        return { cookies: parsed.cookies, credentials: secure ? (parsed.credentials ?? null) : null, room: parsed.room ?? null }
      } catch {
        return null
      }
    },
    save(s) {
      mkdirSync(dir, { recursive: true })
      const json = JSON.stringify(secure ? s : { ...s, credentials: null })
      writeFileSync(file, secure ? cipher.encrypt(json) : json, { mode: 0o600 })
    },
    clear() {
      rmSync(file, { force: true })
    },
  }
}
