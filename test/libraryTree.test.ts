// #20: the library as a tree of folders and playlists (the adapter, and its fake), and the flat list the Folders
// switch gives when off: every playlist, wherever its folder, sorted by its own name; pinned ones first.
import { flatPlaylists } from '../src/lib/libraryTree';
import type { LibraryNode } from '../src/spotify/adapter';
import { createFakeSpotify } from '../src/spotify/fake';

const pl = (name: string, pinned = false): LibraryNode => ({ kind: 'playlist', uri: `spotify:playlist:${name.toLowerCase().replace(/\W+/g, '-')}`, name, pinned, imageUrl: null, owner: 'me' });
const folder = (name: string, items: LibraryNode[], pinned = false): LibraryNode => ({ kind: 'folder', uri: `spotify:user:me:folder:${name.length}`, name, pinned, items });

const TREE: LibraryNode[] = [
  pl('Zebra'),
  folder('📁 03. Div 📦', [pl('mango'), folder('Deeper', [pl('Apple'), pl('Échos')]), pl('Banana')]),
  pl('Pinned last', true),
  folder('📁 01. Empty', []),
  pl('cherry'),
  pl('10 songs'),
  pl('9 songs'),
];

describe('flattening the library', () => {
  const names = (tree: LibraryNode[]) => flatPlaylists(tree).map((p) => p.name);

  it('lists every playlist, nested folders included, and no folders', () => {
    expect(names(TREE)).toHaveLength(9);
    expect(flatPlaylists(TREE).every((p) => p.kind === 'playlist')).toBe(true);
  });

  it("sorts by each playlist's own name: not by its folder, case and accents aside, numbers as numbers", () => {
    expect(names(TREE)).toEqual(['Pinned last', '9 songs', '10 songs', 'Apple', 'Banana', 'cherry', 'Échos', 'mango', 'Zebra']);
  });

  it('puts the pinned ones first, in the order Spotify has them, even from inside a folder', () => {
    const tree = [pl('B pinned', true), folder('F', [pl('A pinned', true), pl('A')]), pl('C')];
    expect(names(tree)).toEqual(['B pinned', 'A pinned', 'A', 'C']);
  });

  it('a pinned folder pins nothing by itself: its playlists sort in with the rest', () => {
    expect(names([pl('B'), folder('Pinned folder', [pl('A')], true)])).toEqual(['A', 'B']);
  });

  it('an empty library is an empty list', () => {
    expect(flatPlaylists([])).toEqual([]);
  });
});

describe("the fake's library tree", () => {
  it('gives the tree it was made with', async () => {
    expect(await createFakeSpotify({ library: TREE }).libraryTree()).toEqual(TREE);
  });
  it('gives its own playlists, at the top level, when given none', async () => {
    const tree = await createFakeSpotify().libraryTree();
    expect(tree.length).toBeGreaterThan(0);
    expect(tree.every((n) => n.kind === 'playlist')).toBe(true);
  });
});
