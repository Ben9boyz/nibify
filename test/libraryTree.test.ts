// #20: the library as a tree of folders and playlists (the adapter, and its fake), and the flat list the Folders
// switch gives when off: every playlist, wherever its folder, sorted by its own name; pinned ones first.
import { coversIn, flatPlaylists, folderSummary, libraryLevel, libraryView } from '../src/lib/libraryTree';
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

// nibify's own grid in the library (the owner's ask, Report 8): shown while Spotify's sort and view picker says grid,
// in the order it says where nibify can follow it
describe("Spotify's sort and view picker, read", () => {
  it("tells its four views (Report 7) and the sort nibify can follow", () => {
    expect(libraryView('Creator, Compact list view')).toEqual({ layout: 'list', compact: true, sort: 'creator' });
    expect(libraryView('Creator, Default list view')).toEqual({ layout: 'list', compact: false, sort: 'creator' });
    expect(libraryView('Recents, Compact grid view')).toEqual({ layout: 'grid', compact: true, sort: 'custom' });
    expect(libraryView('Alphabetical, Default grid view')).toEqual({ layout: 'grid', compact: false, sort: 'name' });
    expect(libraryView('Recently Added, Default grid view')).toMatchObject({ sort: 'custom' });
    expect(libraryView(null)).toEqual({ layout: 'list', compact: false, sort: 'custom' });
  });
});

describe('what the library shows', () => {
  const names = (nodes: LibraryNode[]) => nodes.map((n) => n.name);
  const base = { folders: true, at: [] as string[], sort: 'custom' as const, query: '' };

  it("with Folders on, the top level as Spotify has it: folders and playlists, pinned first", () => {
    expect(names(libraryLevel(TREE, base))).toEqual(['Pinned last', 'Zebra', '📁 03. Div 📦', '📁 01. Empty', 'cherry', '10 songs', '9 songs']);
  });

  it('inside a folder, and a folder inside it, what each holds; a folder gone means the top', () => {
    const div = TREE[1]!.uri;
    expect(names(libraryLevel(TREE, { ...base, at: [div] }))).toEqual(['mango', 'Deeper', 'Banana']);
    const deeper = (TREE[1] as Extract<LibraryNode, { kind: 'folder' }>).items[1]!.uri;
    expect(names(libraryLevel(TREE, { ...base, at: [div, deeper] }))).toEqual(['Apple', 'Échos']);
    expect(libraryLevel(TREE, { ...base, at: ['spotify:user:me:folder:gone'] })).toHaveLength(7);
  });

  it('sorts by name (folders in among them), or by creator, as Spotify is set; pinned first still', () => {
    expect(names(libraryLevel(TREE, { ...base, sort: 'name' }))).toEqual(['Pinned last', '📁 01. Empty', '📁 03. Div 📦', '9 songs', '10 songs', 'cherry', 'Zebra']);
    const tree = [{ ...(pl('A') as any), owner: 'zoe' }, { ...(pl('B') as any), owner: 'ann' }, folder('F', [])];
    expect(names(libraryLevel(tree, { ...base, sort: 'creator' }))).toEqual(['F', 'B', 'A']);
  });

  it('with Folders off, every playlist, no folders, by name unless Spotify sorts otherwise (#20)', () => {
    expect(names(libraryLevel(TREE, { ...base, folders: false }))).toEqual(names(flatPlaylists(TREE)));
    expect(names(libraryLevel(TREE, { ...base, folders: false, sort: 'name' }))).toEqual(names(flatPlaylists(TREE)));
  });

  it("searched, every playlist that matches, wherever its folder (as Spotify's own search does)", () => {
    expect(names(libraryLevel(TREE, { ...base, query: 'ECHO' }))).toEqual(['Échos']);
    expect(names(libraryLevel(TREE, { ...base, at: [TREE[1]!.uri], query: 'nan' }))).toEqual(['Banana']);
  });

  it("a folder says what it holds, as Spotify does", () => {
    const f = (items: LibraryNode[]) => folder('F', items) as Extract<LibraryNode, { kind: 'folder' }>;
    expect(folderSummary(f([folder('a', []), folder('b', []), folder('c', [])]))).toBe('3 folders');
    expect(folderSummary(f([pl('a')]))).toBe('1 playlist');
    expect(folderSummary(f([folder('a', []), pl('b'), pl('c')]))).toBe('1 folder, 2 playlists');
    expect(folderSummary(f([]))).toBe('Empty');
  });

  it("a folder's tile shows the first four covers in it, nested ones too", () => {
    const pic = (name: string) => ({ ...(pl(name) as any), imageUrl: `https://i.scdn.co/image/${name}` });
    const f = folder('F', [pic('a'), folder('G', [pic('b'), pl('none'), pic('c')]), pic('d'), pic('e')]) as Extract<LibraryNode, { kind: 'folder' }>;
    expect(coversIn(f)).toEqual(['a', 'b', 'c', 'd'].map((n) => `https://i.scdn.co/image/${n}`));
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
