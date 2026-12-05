// The view on screen, with back / forward, kept between launches (per computer; it is only a convenience).
import { History, isPassing, sameView, type View } from './nav'

const KEY = 'nibify:history'

function load(): History {
  try {
    return History.restore(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return new History()
  }
}

let history = load()
// the listening view and the end page are moments, not places to reopen in: nothing is playing yet at launch
while (isPassing(history.current) && history.canBack) history.back()
if (isPassing(history.current)) history = new History()

export const nav = $state({
  view: history.current,
  canBack: history.canBack,
  canForward: history.canForward,
})

function sync(): void {
  if (!sameView(nav.view, history.current)) nav.view = history.current
  nav.canBack = history.canBack
  nav.canForward = history.canForward
  try {
    localStorage.setItem(KEY, JSON.stringify(history.snapshot()))
  } catch {
    // (no storage: the app still works, it just won't remember)
  }
}

export function go(view: View): void {
  history.go(view)
  sync()
}

export function back(): void {
  history.back()
  sync()
}

export function forward(): void {
  history.forward()
  sync()
}

/** Logging out: the next account starts on Records. */
export function resetNav(): void {
  history = new History()
  sync()
}
