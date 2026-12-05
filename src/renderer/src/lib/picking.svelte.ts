// Picking songs in a list on screen (lib/selection.ts's rules), shared by the album and mix pages: reactive, with the
// keys read straight off the click (Ctrl / Cmd adds or takes away, Shift picks a run).
import { Selection } from './selection'

// (the sets here are replaced on every change, never changed in place: plain ones are enough)
/* eslint-disable svelte/prefer-svelte-reactivity */
export function picker<T>(list: () => readonly T[]) {
  const selection = new Selection()
  const state = $state({ picked: new Set<number>() })
  const sync = (): void => {
    state.picked = new Set(selection.indices)
  }
  return {
    has: (i: number): boolean => state.picked.has(i),
    get size(): number {
      return state.picked.size
    },
    click(i: number, e: MouseEvent | KeyboardEvent): void {
      selection.click(i, { toggle: e.metaKey || e.ctrlKey, range: e.shiftKey })
      sync()
    },
    /** before a drag or a right-click: keeps a selection that includes `i`, else picks `i` alone */
    press(i: number): void {
      selection.press(i)
      sync()
    },
    clear(): void {
      selection.clear()
      sync()
    },
    /** the picked items, in list order */
    items(): T[] {
      void state.picked // (read reactively)
      return selection.pick(list())
    },
  }
}
/* eslint-enable svelte/prefer-svelte-reactivity */
