// How you're listening: Free (the default) or Intentional, kept on this computer for each account.
export type ListeningMode = 'free' | 'intentional'

interface Store {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const key = (username: string): string => `nibify:listening:${username}`

export function readMode(store: Store, username: string | null): ListeningMode {
  if (username === null) return 'free'
  try {
    return store.getItem(key(username)) === 'intentional' ? 'intentional' : 'free'
  } catch {
    return 'free'
  }
}

export function writeMode(store: Store, username: string, mode: ListeningMode): void {
  try {
    store.setItem(key(username), mode)
  } catch {
    // (no storage: it just won't be remembered)
  }
}
