// How you're listening: Free (the default) or Intentional. Kept on this computer. Tune the room (#16) is where
// it is switched; until then it only changes when something sets `nibify:listening` here.
export type ListeningMode = 'free' | 'intentional'

const KEY = 'nibify:listening'

function saved(): ListeningMode {
  try {
    return localStorage.getItem(KEY) === 'intentional' ? 'intentional' : 'free'
  } catch {
    return 'free'
  }
}

export const room = $state({ mode: saved() })

export function setListeningMode(mode: ListeningMode): void {
  room.mode = mode
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    // (no storage: it just won't be remembered)
  }
}
