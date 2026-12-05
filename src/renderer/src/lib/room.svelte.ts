// How you're listening: Free (the default) or Intentional, per account (lib/room.ts). Tune the room (#16) is
// where it is switched; read again at login and logout.
import { readMode, writeMode, type ListeningMode } from './room'

let username: string | null = null

export const room = $state({ mode: 'free' as ListeningMode })

/** Login (with the account) and logout (null). */
export function loadRoom(account: string | null): void {
  username = account
  room.mode = readMode(localStorage, account)
}

export function setListeningMode(mode: ListeningMode): void {
  room.mode = mode
  if (username !== null) writeMode(localStorage, username, mode)
}
