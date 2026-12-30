// The sleeve of a record whose picture doesn't come (lib/pictures): warm card, a thin printed frame and the record's first
// letter, as parts/Cover's for one that has no picture. Drawn once per letter.
const drawn = new Map<string, string>();

export const firstLetter = (name: string): string => ([...name.trim()][0] ?? '').toUpperCase();

/** the plain sleeve as a picture (the colours of parts/Cover's `.nocover`) */
export function plainSleeve(letter: string): string {
  let url = drawn.get(letter);
  if (!url) {
    const text = letter.replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'));
    // fixed colour: warm card and the ink printed on it
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><radialGradient id="c" cx=".3" cy=".12" r="1.1"><stop stop-color="#6a5442"/><stop offset=".48" stop-color="#46362a"/><stop offset="1" stop-color="#2c211a"/></radialGradient><path fill="url(#c)" d="M0 0h200v200H0z"/><path fill="none" stroke="#ecdcc0" stroke-opacity=".26" d="M14 14h172v172H14z"/><text x="100" y="131" text-anchor="middle" font-family="Georgia,serif" font-size="92" fill="#ecdcc0" fill-opacity=".92">${text}</text></svg>`;
    drawn.set(letter, (url = `data:image/svg+xml,${encodeURIComponent(svg)}`));
  }
  return url;
}
