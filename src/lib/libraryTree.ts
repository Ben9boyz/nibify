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
