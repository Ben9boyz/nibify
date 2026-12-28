// What a search finds, the same in the library and in an open playlist: a name is found the way you'd type it, with no
// accents (Åse: ase), no letters your keyboard may lack (Ørsted: orsted, Ærlig: aerlig) and no marks (Don’t: dont, don't;
// AC/DC: acdc; R.E.M.: rem). The 2D view's own search does the same (nibFold in its index.js).

const LETTERS: Record<string, string> = { ø: 'o', æ: 'ae', œ: 'oe', ß: 'ss', đ: 'd', ð: 'd', ł: 'l', þ: 'th', ı: 'i' };
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[øæœßđðłþı]/g, (c) => LETTERS[c]!);
const bare = (s: string) => s.replace(/[^\p{L}\p{N}\s]/gu, '');

/** the text a search looks through: without its marks, and with them (a band called “!!!”) */
export const searchable = (text: string): string => {
  const p = plain(text);
  const b = bare(p);
  return b === p ? p : `${b}\n${p}`;
};

/** the words looked for; all of them must be there */
export const wordsOf = (query: string): string[] =>
  plain(query)
    .split(/\s+/)
    .map((w) => bare(w) || w)
    .filter(Boolean);
