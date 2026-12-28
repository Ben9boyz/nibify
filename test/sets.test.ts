import { completeSets } from '../src/lib/sets';

const sheet = (css: string) => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  return style.sheet!;
};
afterEach(() => document.head.replaceChildren());

describe("Spotify's own class names in the theme's rules", () => {
  const OURS = 'body.nibify .page :not(:where(:is(.encore-bright-accent-set, .encore-over-media-set):not(.encore-base-set)), :where(:is(.encore-bright-accent-set, .encore-over-media-set):not(.encore-base-set)) *) { color: red }';

  it('a coloured set the theme has never heard of is put into its rules', () => {
    sheet('.encore-dark-theme .encore-base-set, .encore-dark-theme .encore-brand-new-set { --text-base: #fff } @media (min-width: 1px) { .encore-bright-accent-set { --text-base: #000 } }');
    const ours = sheet(OURS);
    expect(completeSets()).toEqual(['.encore-brand-new-set']);
    const said = (ours.cssRules[0] as CSSStyleRule).selectorText;
    expect(said.match(/\.encore-brand-new-set/g)).toHaveLength(2);
    expect(said.match(/\.encore-bright-accent-set/g)).toHaveLength(2);
    // (asked again, nothing's new)
    expect(completeSets()).toEqual([]);
  });

  it("another version's name for a list row's picture side too, and Spotify's own rules stay as they are", () => {
    const theirs = sheet('.e-200000-list-row__header-side { width: 1px } .encore-over-media-set, .encore-new-set { color: blue }');
    const ours = sheet('body.acc-compact-rows [role="row"] :is(.e-101111-legacy-list-row__header-side, .x) > * { max-width: 36px }');
    expect(completeSets()).toEqual(['.e-200000-list-row__header-side']);
    expect((ours.cssRules[0] as CSSStyleRule).selectorText).toContain('.e-101111-legacy-list-row__header-side, .e-200000-list-row__header-side, .x');
    expect((theirs.cssRules[1] as CSSStyleRule).selectorText).toBe('.encore-over-media-set, .encore-new-set');
  });
});
