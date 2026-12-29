// The owner's ask: the bottom bar and the library on the left wear the Nibify sidebar's card (a see-through shade
// over the room, still readable), in the right panel's floating shape: rounded, a hairline, a soft shadow.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const strip = (s: string) => s.replace(/\/\*[^]*?\*\//g, '');
const css = strip(readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8'));
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));
const sidebar = strip(readFileSync(join(__dirname, '../src/parts/Sidebar.svelte'), 'utf8'));

const card = (sel: RegExp) => rules.find((r) => sel.test(r.sel) && /background:\s*var\(--nib-card\)/.test(r.body));

describe('the floating cards', () => {
  it("the card's fill is one token, the one the Nibify sidebar's cards wear", () => {
    expect(css).toMatch(/--nib-card:\s*color-mix\(in srgb, var\(--nib-shade\) 15%, transparent\)/);
    expect(sidebar).toMatch(/\.player \{[^}]*background: var\(--nib-card\)/);
  });

  for (const [what, sel] of [
    ['the bottom bar', /body\.nibify\.nib-bar \.main-nowPlayingBar-container/],
    ['the library', /body\.nibify\.nib-library \.Root__nav-bar/],
  ] as const) {
    it(`${what} is a floating card: the shade, rounded, a hairline, a soft shadow`, () => {
      const r = card(sel);
      expect(r, what).toBeTruthy();
      expect(r!.body).toMatch(/border-radius:\s*16px/);
      expect(r!.body).toMatch(/outline:\s*1px solid var\(--nib-line\)/);
      expect(r!.body).toMatch(/box-shadow:/);
    });
  }

  it("the bar's album is Spotify's own art's size, 56 px, flat in the bar; with its record out, 68 px and up over its edge (the owner's ask)", () => {
    const host = (sel: string) => rules.find((r) => r.sel === `body.nibify.nib-bar${sel} .nib-bar-record-host`)?.body;
    expect(host('')).toMatch(/height:\s*68px/);
    expect(host('')).toMatch(/transform:\s*scale\(calc\(56 \/ 68\)\)/);
    expect(host('.nib-bar-up')).toMatch(/transform:\s*translateY\(-4px\)/);
    const art = rules.find((r) => /\.main-nowPlayingWidget-coverArt/.test(r.sel) && /width:/.test(r.body));
    expect(art?.body).toMatch(/width:\s*56px/);
    expect(art?.body).toMatch(/height:\s*56px/);
  });

  it("the play knob and the buttons beside it share one middle line (the owner's screenshot)", () => {
    const row = rules.find((r) => /\.player-controls__left/.test(r.sel) && /\.player-controls__right/.test(r.sel));
    expect(row?.body).toMatch(/align-items:\s*center\s*!important/);
  });

  it("the play knob is the same size as the buttons beside it, 34 px (the owner's ask)", () => {
    const knob = rules.filter((r) => /control-button-playpause'\](\s*>\s*span)?$/.test(r.sel) && /width:/.test(r.body));
    expect(knob.length).toBe(2);
    for (const r of knob) {
      expect(r.body).toMatch(/width:\s*34px/);
      expect(r.body).toMatch(/height:\s*34px/);
    }
  });

  it("nothing clips the cards: the library's resize handle lies just outside it", () => {
    for (const sel of [/\.main-nowPlayingBar-container/, /body\.nibify\.nib-library \.Root__nav-bar/]) {
      expect(card(sel)!.body).not.toMatch(/overflow:\s*(hidden|clip)/);
    }
  });

  it('nothing inside the library paints it solid again', () => {
    const solid = rules.filter((r) => /body\.nibify\.nib-library/.test(r.sel) && /background:\s*var\(--nib-panel\)/.test(r.body));
    expect(solid.map((r) => r.sel)).toEqual([]);
    const ground = rules.find((r) => /body\.nibify\.nib-library :is\(\.Root__nav-bar, #Desktop_LeftSidebar_Id\)/.test(r.sel) && /--background-base:/.test(r.body));
    expect(ground?.body).toMatch(/--background-base:\s*transparent/);
  });

  it("the sleeve lies flat at once: its transform is never eased, or it would turn over a second time", () => {
    const eased = [...css.matchAll(/([^{}]*\.nib-pull[^{}]*)\{([^}]*)\}/g)].filter(([, , rules]) => /transition:[^;]*\btransform\b/.test(rules!));
    expect(eased.map(([, which]) => which!.trim())).toEqual([]);
  });
});
