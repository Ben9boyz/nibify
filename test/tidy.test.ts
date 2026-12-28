// Tidy up on My playlists (vendor accueil): the folders it suggests for loose playlists.
import { readFileSync } from 'node:fs';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const cut = (a: string, b: string) => code.slice(code.indexOf(a), code.indexOf(b, code.indexOf(a)));
const { refineFolders } = new Function(`const tr = (s) => s; ${cut('const REFINE_SIM', 'async function analyzeLibrary')} return { refineFolders };`)() as any;

type Folder = { type: 'folder'; name: string; uri: string };
/** `each` playlists of every kind, those of a kind sharing artists; the first few in a folder when `inside` says so */
function library(kinds: string[], each: number, folders: Folder[] = [], inside: Record<string, number> = {}) {
  const where: Record<string, unknown> = {}, artistsOf: Record<string, string[]> = {}, names: Record<string, string> = {};
  for (const k of kinds) for (let i = 0; i < each; i++) {
    const uri = `spotify:playlist:${k}${i}`;
    where[uri] = { label: '', sub: i < (inside[k] ?? 0) ? k : null, name: `${k} ${['nights', 'drive', 'room', 'days'][i % 4]}` };
    artistsOf[uri] = Array.from({ length: 12 }, (_, n) => `${k}-${(i * 5 + n) % 20}`);
    for (const a of artistsOf[uri]!) names[a] = a;
  }
  return refineFolders([{ label: '', folder: { uri: null, items: folders } }], where, artistsOf, names);
}

it('suggests a folder for each kind when there are no folders at all', () => {
  const { newSubs, joins } = library(['Jazz', 'Techno', 'Folk'], 8);
  expect(joins).toEqual([]);
  expect(newSubs.map((p: any) => p.name).sort()).toEqual(['Folk', 'Jazz', 'Techno']);
  for (const p of newSubs) {
    expect(p.folderUri).toBeNull();
    expect(p.members).toHaveLength(8);
    expect(p.members.every((m: any) => m.name.startsWith(p.name))).toBe(true);
  }
});

it('a loose playlist goes into the folder you have for its kind', () => {
  const { newSubs, joins } = library(['Jazz', 'Techno'], 8, [{ type: 'folder', name: 'Jazz', uri: 'spotify:folder:j' }], { Jazz: 6 });
  expect(joins.map((x: any) => [x.uri, x.toFolder])).toEqual([['spotify:playlist:Jazz6', 'spotify:folder:j'], ['spotify:playlist:Jazz7', 'spotify:folder:j']]);
  expect(newSubs.map((p: any) => p.name)).toEqual(['Techno']);
});

it('is quick with hundreds of playlists', () => {
  const t = performance.now();
  library(Array.from({ length: 20 }, (_, i) => `Kind${'abcdefghijklmnopqrst'[i]}`), 20);
  expect(performance.now() - t).toBeLessThan(4000);
});
