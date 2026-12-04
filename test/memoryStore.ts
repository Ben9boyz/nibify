import type { SessionStore, SavedSession } from '../src/main/niben'

/** A session store that lives only as long as the test. */
export function memoryStore(opts: { canKeepSecrets?: boolean } = {}): SessionStore {
  let saved: SavedSession | null = null
  return {
    canKeepSecrets: opts.canKeepSecrets ?? true,
    load: () => (saved ? structuredClone(saved) : null),
    save: (s) => {
      saved = structuredClone(s)
    },
    clear: () => {
      saved = null
    },
  }
}
