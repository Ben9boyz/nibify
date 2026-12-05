// Search's rules, apart from the screen: what each filter chip shows, the top result, what you already own,
// the recent searches, and making sure only the latest typed search ever reaches the screen.
import type { Album, Artist, Mix, SearchResults, Track } from '@shared/types'
import { fileUnder } from '@shared/filing'

export type SearchFilter = 'all' | 'songs' | 'artists' | 'albums' | 'mixes' | 'mine'
export const FILTERS: { value: SearchFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'songs', label: 'Songs' },
  { value: 'artists', label: 'Artists' },
  { value: 'albums', label: 'Albums' },
  { value: 'mixes', label: 'Mixes' },
  { value: 'mine', label: 'In my library' },
]

export type TopResult = { kind: 'artist'; artist: Artist } | { kind: 'album'; album: Album } | { kind: 'song'; song: Track }

export interface Shown {
  /** only under All and In my library */
  top: TopResult | null
  songs: Track[]
  artists: Artist[]
  albums: Album[]
  mixes: Mix[]
  /** is this album or mix in your library? (the brass tick) */
  owns(item: { uri: string }): boolean
}

/** What's in the library, to tell what you own. */
export interface Owned {
  albums: readonly Album[]
  mixes: readonly Mix[]
}

const starts = (name: string, q: string): boolean => {
  const n = name.toLocaleLowerCase()
  const w = q.toLocaleLowerCase()
  return w !== '' && (n.startsWith(w) || fileUnder(name).toLocaleLowerCase().startsWith(w))
}

/** What the page shows for `filter`. Spotify's own order is kept throughout. */
export function shown(r: SearchResults, filter: SearchFilter, owned: Owned): Shown {
  const ownedUris = new Set([...owned.albums, ...owned.mixes].map((x) => x.uri))
  const owns = (item: { uri: string }): boolean => ownedUris.has(item.uri)
  const mine = filter === 'mine'
  const byArtist = new Set(owned.albums.flatMap((a) => [a.artist, a.artistId ?? ''].filter(Boolean)))
  const songs = mine ? r.songs.filter((t) => t.albumUri !== null && ownedUris.has(t.albumUri)) : r.songs
  const artists = mine ? r.artists.filter((a) => byArtist.has(a.id) || byArtist.has(a.name)) : r.artists
  const albums = mine ? r.albums.filter(owns) : r.albums
  const mixes = mine ? r.mixes.filter(owns) : r.mixes
  const show = (kind: SearchFilter): boolean => filter === 'all' || mine || filter === kind
  const pick = {
    songs: show('songs') ? songs : [],
    artists: show('artists') ? artists : [],
    albums: show('albums') ? albums : [],
    mixes: show('mixes') ? mixes : [],
  }
  let top: TopResult | null = null
  if (filter === 'all' || mine) {
    const named = artists.find((a) => starts(a.name, r.query))
    if (named) top = { kind: 'artist', artist: named }
    else if (albums[0]) top = { kind: 'album', album: albums[0] }
    else if (songs[0]) top = { kind: 'song', song: songs[0] }
    else if (artists[0]) top = { kind: 'artist', artist: artists[0] }
  }
  return { top, ...pick, owns }
}

export const RECENT_KEPT = 6

/** The recent searches with `query` put first: newest first, no repeats (whatever the case), under two letters
 *  not kept. */
export function rememberSearch(list: readonly string[], query: string): string[] {
  const q = query.trim()
  if ([...q].length < 2) return [...list]
  const same = q.toLocaleLowerCase()
  return [q, ...list.filter((r) => r.toLocaleLowerCase() !== same)].slice(0, RECENT_KEPT)
}

/** Where a login's recent searches are kept on this computer. */
export const recentKey = (username: string): string => `nibify:recent-searches:${username}`

/** The recent searches as kept (JSON): only searches, no repeats, at most RECENT_KEPT. */
export function readRecent(raw: string | null): string[] {
  let v: unknown
  try {
    v = JSON.parse(raw ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(v)) return []
  return v
    .filter((x): x is string => typeof x === 'string')
    .reverse()
    .reduce<string[]>(rememberSearch, [])
}

/** Typed searches can answer out of order: each one takes a turn, and only the latest turn's answer counts. */
export class Latest {
  private turn = 0
  begin(): number {
    return ++this.turn
  }
  current(turn: number): boolean {
    return turn === this.turn
  }
  /** no answer still on its way counts any more */
  stop(): void {
    this.turn++
  }
}
