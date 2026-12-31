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
  const skins = readFileSync(join(__dirname, '../src/theme/skins.css'), 'utf8');
  const sheets = [...parts.filter((p) => !OWN.includes(p.file)), { file: 'nibify.css', css: theme }, { file: 'skins.css', css: skins }];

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
  // (a mood's own hue: the 2D view sets it on its pocket and its pin)
  set.add('--nib-hue');
  const read = files.flatMap(({ f, s }) => [...s.matchAll(/var\(\s*(--nib-[\w-]+)\s*\)/g)].map((m) => `${m[1]} in ${f}`));
  expect(read.length).toBeGreaterThan(100);
  expect([...new Set(read)].filter((r) => !set.has(r.split(' ')[0]!))).toEqual([]);
});

// A :hover on a part that holds hundreds of rows, for one thing in it, has every row's style worked out anew each time
// the mouse comes or goes (10 ms for an open playlist). On the thing itself, or something small round it.
it('nothing that holds a whole list changes what is in it by :hover', () => {
  const BIG = /\.(?:drop|songs|list|rows|shelf|synced|player|room|acc-page|acc-tiles|acc-grid|nib-library-view-host|Root__main-view)(?:\.[\w-]+)*:hover\s+[^,{]/;
  const theme = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
  const compact = readFileSync(join(__dirname, '../vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js'), 'utf8');
  for (const { file, css } of [...parts, { file: 'nibify.css', css: theme }, { file: 'accueil', css: compact }]) expect(`${file}: ${css.match(BIG)?.[0] ?? ''}`).toBe(`${file}: `);
});

// Two small things moving at the window's corners have the browser redraw nearly all of it each time either moves (a
// quarter less to draw since the bar's record turns in steps).
it('what is small and moves all the time does it in steps', () => {
  const vinyl = readFileSync(join(PARTS, 'Vinyl.svelte'), 'utf8');
  const small = [...vinyl.matchAll(/@container \(max-width: 100px\) \{([\s\S]*?)\n  \}/g)].map((m) => m[1]).join('');
  expect(small).toMatch(/\.turn \{\s*animation-timing-function: steps\(54\)/);
  expect(small).toMatch(/\.halo \{\s*animation-timing-function: steps\(/);
  expect(readFileSync(join(PARTS, 'AlbumDrop.svelte'), 'utf8')).toMatch(/animation: eq [\d.]+s steps\(/);
});

// `span ~ span` and the like, with only a tag before the ~ or +: the browser rechecks all that comes after whatever is
// put in, anywhere in Spotify (scrolling a playlist in the drop-down restyled every song in it, for a label elsewhere)
it('no rule goes by a sibling named only by its tag', () => {
  const bare = /(?:^|[\s>+~(,])(?:\*|[a-z][a-z0-9]*)\s*[~+]\s*(?![\d.])[a-z.*:#[]/;
  expect(bare.test('.x > span ~ span')).toBe(true);
  expect(bare.test('.x > .y ~ span')).toBe(false);
  const theme = readFileSync(join(PARTS, '../theme/nibify.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = (css: string) => [...css.matchAll(/([^{};]+)\{/g)].map((m) => m[1]!.trim()).filter((r) => !r.startsWith('@') && bare.test(r));
  // (a part's own names get a class from Svelte: only what it says :global of goes by its tag)
  const inParts = parts.flatMap((p) => rules(p.css.replace(/\/\*[\s\S]*?\*\//g, ''))).filter((r) => r.includes(':global'));
  expect([...rules(theme), ...inParts]).toEqual([]);
});

// The sleeve turns over in 3D; left in 3D once it lay flat, it cost a third more on every frame its songs were scrolled.
it('the sleeve is flat once it has turned over', () => {
  const theme = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
  expect(theme).toMatch(/\n\.nib-pull\.out \{[^}]*transform-style: flat;/);
  expect(theme).toMatch(/\n\.nib-pull\.out \.nib-pull-back \{[^}]*backface-visibility: visible;/);
});

// (one set of drawings: a mask can only be written out in the theme)
it("the bar's shuffle, back, forward, repeat and speaker are full screen's own icons", async () => {
  const { ICONS } = await import('../src/lib/icons');
  const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8').replaceAll('%3C', '<').replaceAll('%3E', '>');
  for (const name of ['shuffle', 'prev', 'next', 'repeat', 'vol', 'mute'] as const) expect(css).toContain(ICONS[name].replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replaceAll('"', "'"));
});

// (it was see-through on Spotify's own pages, by a rule for the others that counted for more: dark words on the dark room)
it("an album's page is painted in its own colours over the rule that has Spotify's other pages see-through", () => {
  const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
  const style = document.head.appendChild(document.createElement('style'));
  // (in the order they stand in)
  const rules = [...css.matchAll(/[^{}]*\{[^{}]*\}/g)].map(([r]) => r).filter((r) => /nib-theirs\.nib-theirs :is\(\.main-view-container|\.main-view-container\[data-nib-page\]\[data-nib-page\][ ,{]/.test(r));
  expect(rules).toHaveLength(2);
  style.textContent = rules.map((r) => r.replace(/background:\s*(?:var|linear)[^;]*;/, 'background: rgb(1, 2, 3) !important;')).join('');
  document.body.className = 'nibify';
  document.body.innerHTML = '<div class="Root__main-view nib-theirs"><div class="main-view-container nib-entity" data-nib-page="light"></div></div>';
  expect(getComputedStyle(document.querySelector('.main-view-container')!).backgroundColor).toBe('rgb(1, 2, 3)');
  style.remove();
  document.body.className = '';
});

// (Spotify's own rules came after nibify's now and then: the big cover stood behind the turntable, and repeat's icon slid off)
it("what Spotify could put back stays nibify's: the hidden cover, the icons' places", async () => {
  const { ICONS } = await import('../src/lib/icons');
  const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
  expect(css).toMatch(/nowPlayingWidget:not\(\[data-nib-np\]\) > \* \{\s*opacity: 0 !important;/);
  expect(css).toMatch(/\[data-nib-mouse\] button:focus-visible \{\s*outline: none !important;/);
  expect(css).toMatch(/\[data-nib-shuffle='on'\]/);
  // (Smart Shuffle has its own icon in the bar too: the same one as in icons.ts)
  const smart = /\[data-nib-shuffle='smart'\] [^{]*::before \{\s*--nib-icon: url\("data:image\/svg\+xml,([^"]+)"\)/.exec(css)![1]!;
  expect(decodeURIComponent(smart).replace(" xmlns='http://www.w3.org/2000/svg'", '').replaceAll("'", '"')).toBe(ICONS.smart);
});

// Dune and Tide give each corner its own size: among other sizes in one rule that says nothing, and the corners came out square.
it('a theme’s corners are always given whole', () => {
  const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(svelte|css)$/.test(f));
  const mixed = files.flatMap((f) => [...readFileSync(`src/${f}`, 'utf8').matchAll(/border-radius:\s*([^;{}]+);/g)].filter(([, v]) => /--sk-[a-z]+-r\b/.test(v!) && !/^var\([^()]*(\([^()]*(\([^()]*\))?[^()]*\))?[^()]*\)( !important)?$/.test(v!.trim())).map(([all]) => `${f}: ${all}`));
  expect(mixed).toEqual([]);
});

// Starlight's and Spotify's panels are plain colours, and a colour can only be a background's last layer: anything after it,
// and the whole background is thrown away (the turntable's preview in the settings was see-through).
it('nothing lies under a theme’s panel in the same background', () => {
  const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(svelte|css)$/.test(f));
  const over = files.flatMap((f) =>
    [...readFileSync(`src/${f}`, 'utf8').matchAll(/background(?:-image)?:\s*([^;{}]+);/g)]
      .filter(([, v]) => {
        const at = v!.indexOf('var(--sk-panel');
        if (at < 0) return false;
        let open = 0;
        return [...v!.slice(at)].some((c) => ((open += c === '(' ? 1 : c === ')' ? -1 : 0), c === ',' && open === 0));
      })
      .map(([all]) => `${f}: ${all}`),
  );
  expect(over).toEqual([]);
});

it('every painted theme has a volume handle of its own', () => {
  const css = readFileSync('src/theme/skins.css', 'utf8');
  const themes = 'midnight starlight forest sunset jazz noir paper blossom tide rain dune spotify'.split(' ');
  const shapes = themes.map((t) => {
    const block = css.slice(css.indexOf(`:root[data-nib-scene='${t}'] {`)).split('\n}')[0]!;
    return ['--sk-knob:', '--sk-knob-w:', '--sk-knob-h:', '--sk-knob-r:'].map((k) => /^[^;]+;/.exec(block.slice(block.indexOf(k)))?.[0]).join();
  });
  expect(shapes.filter((s) => !s.includes('--sk-knob-w'))).toEqual([]);
  expect(new Set(shapes).size).toBe(themes.length);
});

// Home is compact's own page, drawn by React in Spotify and by a stand-in in the tests: a style or a search on a class only
// the stand-in has does nothing in Spotify. Every theme's heading style once sat on such a one.
describe("Home's classes", () => {
  it('are ones the real page has', () => {
    const SRC = join(__dirname, '../src');
    const page = ['CustomApps/accueil/index.js', 'Extensions/accueil-core.js']
      .map((f) => readFileSync(join(__dirname, '../vendor/spicetify-compact/spicetify', f), 'utf8'))
      .join('\n');
    const has = new Set(page.match(/\bacc-[a-z0-9]+(?:-[a-z0-9]+)*/g));
    const lost = (readdirSync(SRC, { recursive: true }) as string[])
      .filter((f) => /\.(css|ts|svelte)$/.test(f))
      .flatMap((f) => [...readFileSync(join(SRC, f), 'utf8').matchAll(/\.(acc-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => ({ f, c: m[1]! })))
      .filter(({ c }) => !has.has(c))
      .map(({ f, c }) => `${f}: ${c}`);
    expect(has.size).toBeGreaterThan(50);
    expect(lost).toEqual([]);
  });
});
