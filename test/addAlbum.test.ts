// An album dropped on a playlist (addToPlaylist in the vendored accueil/index.js).
import { readFileSync } from 'node:fs';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const from = code.indexOf('async function nibAlbumSongs');
const text = code.slice(from, code.indexOf('// API internes manquantes (vérifiées par accueil-core.js) : un', from));

function make(album: unknown, had: string[] = []) {
  const said: string[] = [];
  const add = vi.fn(async () => {});
  const Spicetify = {
    GraphQL: { Definitions: {}, Request: async (_: unknown, { offset }: { offset: number }) => (typeof album === 'function' ? album(offset) : album) },
    Platform: { PlaylistAPI: { getContents: async () => ({ items: had.map((uri) => ({ uri })) }), add } },
  };
  const tr = (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));
  const { addToPlaylist } = new Function('Spicetify', 'tr', 'notify', 'errMsg', 'nibDrag', `${text} return { addToPlaylist };`)(Spicetify, tr, (s: string) => said.push(s), (e: Error) => e.message, {}) as any;
  return { said, add, drop: () => addToPlaylist({ uri: 'spotify:playlist:p', name: 'Mine' }, ['spotify:album:a']) };
}
const page = (uris: string[], totalCount = uris.length) => ({ data: { albumUnion: { tracksV2: { totalCount, items: uris.map((uri) => ({ track: { uri } })) } } } });

it('all its songs go in, those already there left out', async () => {
  const songs = Array.from({ length: 70 }, (_, i) => `spotify:track:${i}`);
  const t = make((offset: number) => page(songs.slice(offset, offset + 50), 70), ['spotify:track:3']);
  await t.drop();
  expect(t.add).toHaveBeenCalledWith('spotify:playlist:p', songs.filter((s) => s !== 'spotify:track:3'), { after: 'end' });
  expect(t.said).toEqual(['69 titres ajoutés à Mine']);
});

it.each([[null], [page([])]])("an album Spotify can't read isn't said to be in there already", async (answer) => {
  const t = make(answer);
  await t.drop();
  expect(t.add).not.toHaveBeenCalled();
  expect(t.said).toEqual(['Ajout impossible : réponse vide']);
});
