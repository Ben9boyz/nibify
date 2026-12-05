// Search as the window uses it: what's typed in the top bar, the filter chip, the latest answer, and the recent
// searches (this computer's, per login). Typing asks niben a moment after the last key; only the answer to the
// latest search is ever shown (lib/search.ts). Logging out stops everything still on its way.
import type { SearchResults } from '@shared/types'
import { Latest, RECENT_KEPT, rememberSearch, type SearchFilter } from './search'
import { rememberFound } from './library.svelte'
import { go, nav } from './nav.svelte'

const RECENT_KEY = 'nibify:recent-searches'
/** wait this long after the last key before asking */
const WAIT_MS = 250

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, RECENT_KEPT) : []
  } catch {
    return []
  }
}

export const search = $state({
  /** what's in the box */
  query: '',
  filter: 'all' as SearchFilter,
  /** the latest answer (for `results.query`, which may be a little behind what's typed) */
  results: null as SearchResults | null,
  /** a search is on its way */
  busy: false,
  error: null as string | null,
  recent: readRecent(),
})

const latest = new Latest()
let timer: ReturnType<typeof setTimeout> | undefined
let box: HTMLInputElement | null = null

const long = (q: string): boolean => [...q.trim()].length >= 2

/** The box changed: search a moment later (an empty or one-letter box shows the recent searches). */
export function setQuery(query: string): void {
  search.query = query
  clearTimeout(timer)
  if (nav.view.kind !== 'search') go({ kind: 'search' })
  if (!long(query)) {
    latest.stop()
    search.results = null
    search.busy = false
    search.error = null
    return
  }
  search.busy = true
  timer = setTimeout(() => void ask(query.trim()), WAIT_MS)
}

async function ask(query: string): Promise<void> {
  const turn = latest.begin()
  search.busy = true
  const r = await window.nibify.search(query)
  if (!latest.current(turn)) return // (a newer search, or a logout, came in meanwhile)
  search.busy = false
  if (r.ok) {
    search.error = null
    search.results = r.value
    rememberFound(r.value.albums, r.value.mixes)
  } else search.error = r.error
}

/** Enter: search now, and keep it among the recent searches. */
export function searchNow(): void {
  if (!long(search.query)) return
  clearTimeout(timer)
  if (search.results?.query !== search.query.trim()) void ask(search.query.trim())
  rememberQuery()
}

/** Keep what's typed among the recent searches (on Enter, or when a result is opened or played). */
export function rememberQuery(): void {
  search.recent = rememberSearch(search.recent, search.query)
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(search.recent))
  } catch {
    // (no storage: just not remembered)
  }
}

export function clearRecent(): void {
  search.recent = []
  try {
    localStorage.removeItem(RECENT_KEY)
  } catch {
    // (no storage)
  }
}

/** A recent search clicked: it goes back in the box and runs again. */
export function searchAgain(query: string): void {
  setQuery(query)
  searchNow()
  box?.focus()
}

export function setFilter(filter: SearchFilter): void {
  search.filter = filter
}

/** The top bar's box registers itself, for Ctrl / Cmd K. Returns the unregister. */
export function searchBox(el: HTMLInputElement): () => void {
  box = el
  return () => {
    if (box === el) box = null
  }
}

/** Ctrl / Cmd K: to the search page, with the box focused and what's in it selected. */
export function focusSearch(): void {
  if (nav.view.kind !== 'search') go({ kind: 'search' })
  box?.focus()
  box?.select()
}

/** Logging out: nothing on its way may land, and the next account starts with an empty box and no history. */
export function resetSearch(): void {
  clearTimeout(timer)
  latest.stop()
  search.query = ''
  search.filter = 'all'
  search.results = null
  search.busy = false
  search.error = null
  clearRecent()
}
