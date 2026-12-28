import { readFileSync } from 'node:fs';
import { searchable, wordsOf } from '../src/lib/finds';

const CASES: [string, string, boolean][] = [
  ['Ærlig talt', 'aerlig', true],
  ['Ærlig talt', 'ærlig', true],
  ['Ørsted', 'orsted', true],
  ['Åse K', 'ase', true],
  ['Beyoncé', 'beyonce', true],
  ['Don’t Stop', "don't", true],
  ['Don’t Stop', 'dont stop', true],
  ['AC/DC', 'acdc', true],
  ['AC/DC', 'ac dc', true],
  ['R.E.M.', 'rem', true],
  ['Straße', 'strasse', true],
  ['!!!', '!!!', true],
  ['Rock & Roll', 'rock & roll', true],
  ['宇多田ヒカル', '宇多田', true],
  ['Moon', '!!!', false],
  ['Low Tide', 'high tide', false],
];

describe('a search finds a name the way you would type it', () => {
  it('in the library and in an open playlist', () => {
    for (const [name, query, there] of CASES) expect([name, query, wordsOf(query).every((w) => searchable(name).includes(w))]).toEqual([name, query, there]);
  });

  it("and in the 2D view's own search", () => {
    const app = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
    const code = app.slice(app.indexOf('const NIB_LETTERS'), app.indexOf('const SearchIcon'));
    const bySearch = new Function(`${code}; return bySearch;`)() as (q: string) => (c: { name: string }) => boolean;
    for (const [name, query, there] of CASES) expect([name, query, bySearch(query)({ name })]).toEqual([name, query, there]);
    expect(bySearch('  ')({ name: 'Moon' })).toBe(true);
  });
});
