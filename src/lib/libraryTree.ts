// The library's Folders switch, off (#20): every playlist in one flat list, wherever its folder, sorted by its own
// name (case and accents aside, numbers as numbers), not by the folder it's in. Pinned playlists stay first, in the
// order Spotify has them; a pinned folder pins nothing by itself.
import type { LibraryNode, LibraryPlaylist } from '../spotify/adapter';

const byName = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export function flatPlaylists(tree: readonly LibraryNode[]): LibraryPlaylist[] {
  const all: LibraryPlaylist[] = [];
  const walk = (nodes: readonly LibraryNode[]) => {
    for (const n of nodes) {
      if (n.kind === 'folder') walk(n.items);
      else all.push(n);
    }
  };
  walk(tree);
  const pinned = all.filter((p) => p.pinned);
  const rest = all.filter((p) => !p.pinned).sort((a, b) => byName.compare(a.name, b.name));
  return [...pinned, ...rest];
}

/** The sort nibify can follow: by name, by creator, or Spotify's own (custom) order. Recents and Recently added need
 *  dates nibify isn't given: Spotify's own order stands in. */
export type LibrarySort = 'name' | 'creator' | 'custom';
/** How the library shows, as Spotify's sort and view picker is set: list or grid, compact or default */
export interface LibraryView {
  layout: 'list' | 'grid';
  compact: boolean;
  sort: LibrarySort;
}

/** Spotify's sort and view picker, read from its label ("Creator, Compact grid view", Report 7); a list when it
 *  can't be read */
export function libraryView(label: string | null | undefined): LibraryView {
  const [sortName = '', view = ''] = (label ?? '').toLowerCase().split(',').map((s) => s.trim());
  const sort: LibrarySort = sortName === 'alphabetical' ? 'name' : sortName === 'creator' ? 'creator' : 'custom';
  return { layout: /\bgrid\b/.test(view) ? 'grid' : 'list', compact: /\bcompact\b/.test(view), sort };
}

type LibraryFolder = Extract<LibraryNode, { kind: 'folder' }>;

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Does a name hold every word of what's typed (case and accents aside) */
export function nameMatches(name: string, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return words.every((w) => fold(name).includes(w));
}

function sorted<T extends LibraryNode>(nodes: readonly T[], sort: LibrarySort): T[] {
  const pinned = nodes.filter((n) => n.pinned);
  const rest = nodes.filter((n) => !n.pinned);
  if (sort === 'name') rest.sort((a, b) => byName.compare(a.name, b.name));
  if (sort === 'creator')
    rest.sort((a, b) => {
      // (folders have no creator: first, by name)
      const ka = a.kind === 'folder' ? '' : a.owner;
      const kb = b.kind === 'folder' ? '' : b.owner;
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
      return byName.compare(ka, kb) || byName.compare(a.name, b.name);
    });
  return [...pinned, ...rest];
}

/** What nibify's library shows: with Folders on, the folder it's in (`at`, a path of folder addresses; one no longer
 *  there means the top); with Folders off, or while searched, every playlist (that matches), by name unless Spotify's
 *  sort says otherwise (Spotify's own order means nothing across folders, #20). */
export function libraryLevel(tree: readonly LibraryNode[], { folders, at, sort, query }: { folders: boolean; at: readonly string[]; sort: LibrarySort; query: string }): LibraryNode[] {
  const all = () => {
    const out: LibraryPlaylist[] = [];
    const walk = (nodes: readonly LibraryNode[]) => nodes.forEach((n) => (n.kind === 'folder' ? walk(n.items) : out.push(n)));
    walk(tree);
    return out;
  };
  const flatSort = sort === 'custom' ? 'name' : sort;
  if (query.trim()) return sorted(all().filter((p) => nameMatches(p.name, query)), flatSort);
  if (!folders) return sorted(all(), flatSort);
  let level: readonly LibraryNode[] = tree;
  for (const uri of at) {
    const f = level.find((n): n is LibraryFolder => n.kind === 'folder' && n.uri === uri);
    if (!f) return sorted(tree, sort);
    level = f.items;
  }
  return sorted(level, sort);
}

/** What a folder holds, as Spotify says it ("3 folders", "6 playlists") */
export function folderSummary(folder: LibraryFolder): string {
  const folders = folder.items.filter((n) => n.kind === 'folder').length;
  const playlists = folder.items.length - folders;
  const say = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  if (!folders && !playlists) return 'Empty';
  return [folders && say(folders, 'folder'), playlists && say(playlists, 'playlist')].filter(Boolean).join(', ');
}

/** A folder's tile: the first four covers in it, nested folders' too */
export function coversIn(folder: LibraryFolder, n = 4): string[] {
  const out: string[] = [];
  const walk = (nodes: readonly LibraryNode[]) => {
    for (const x of nodes) {
      if (out.length >= n) return;
      if (x.kind === 'folder') walk(x.items);
      else if (x.imageUrl) out.push(x.imageUrl);
    }
  };
  walk(folder.items);
  return out;
}
