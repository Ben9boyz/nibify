// The parts' styles, read as text: things the DOM tests can't see.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PARTS = join(__dirname, '../src/parts');
const parts = readdirSync(PARTS)
  .filter((f) => f.endsWith('.svelte'))
  .map((f) => ({ file: f, css: readFileSync(join(PARTS, f), 'utf8').split('<style>')[1] ?? '' }));

describe("the parts' styles", () => {
  // Svelte scopes keyframes to their component, so an animation whose keyframes live elsewhere (nibify-old kept
  // `spin` in app.css) silently never runs: the sidebar's record stood still.
  it.each(parts)('$file: every animation has its keyframes in the same part', ({ css }) => {
    const used = [...css.matchAll(/animation(?:-name)?:\s*([a-z][\w-]*)/g)].map((m) => m[1]!).filter((n) => n !== 'none');
    const defined = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]!));
    expect(used.filter((n) => !defined.has(n))).toEqual([]);
  });
});

// #6: the room's colours come from the cover and the clock, so the parts and the theme use only the --nib-* tokens.
// Records and covers keep their own fixed colours (Vinyl, Sleeve, Cover), and a rule may keep one when it says why
// with a `fixed colour:` comment (the play knob). Shadows are darkness, not colour, and stay.
describe('colours come from the room', () => {
  const OWN = ['Vinyl.svelte', 'Sleeve.svelte', 'Cover.svelte'];
  const theme = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8')
    .replace(/@property[^{]*\{[^}]*\}/g, '') // the tokens' registrations
    .replace(/^:root \{[^}]*\}/m, ''); // the tokens themselves
  const sheets = [...parts.filter((p) => !OWN.includes(p.file)), { file: 'nibify.css', css: theme }];

  const hardColours = (css: string): string[] =>
    css
      .replace(/[^{}]*\{[^{}]*fixed colour:[^{}]*\}/g, '') // rules that say why they keep a colour
      .replace(/\/\*[^]*?\*\//g, '')
      .replace(/box-shadow:[^;]*;/g, '')
      .match(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(|\b(?:white|black)\b(?!-)/gi) ?? [];

  it.each(sheets)('$file uses only the room tokens', ({ css }) => {
    expect(hardColours(css)).toEqual([]);
  });

  it('catches a hard-coded colour', () => {
    expect(hardColours('.x { color: #fff; } .y { background: rgba(1, 2, 3, 0.5); }')).toHaveLength(2);
    expect(hardColours('.x { /* fixed colour: why */ color: #fff; }')).toEqual([]);
    expect(hardColours('.x { background: color-mix(in srgb, red 80%, white); white-space: nowrap; }')).toEqual(['white']);
  });
});

// A name that isn't there draws nothing wrong anyone would notice: the line is only dropped, and what's inherited shows.
it("every --nib- name that's read is set somewhere", () => {
  const src = join(__dirname, '../src');
  const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.(svelte|ts|css)$/.test(f)).map((f) => ({ f, s: readFileSync(join(src, f), 'utf8') }));
  const set = new Set(files.flatMap(({ s }) => [...s.matchAll(/(--nib-[\w-]+)['"`]?\s*[:,=\]]/g)].map((m) => m[1]!)));
  // (`--nib-${kind}-row`, twod/look.svelte.ts)
  for (const kind of ['playlists', 'albums']) set.add(`--nib-${kind}-row`);
  const read = files.flatMap(({ f, s }) => [...s.matchAll(/var\(\s*(--nib-[\w-]+)\s*\)/g)].map((m) => `${m[1]} in ${f}`));
  expect(read.length).toBeGreaterThan(100);
  expect([...new Set(read)].filter((r) => !set.has(r.split(' ')[0]!))).toEqual([]);
});
