// The whole-page report (the Report button at the top, while nibify is being made): Spotify's page as it is now, as
// a tree, short enough to paste.
import { treeOf } from '../src/lib/devreport';

describe('the whole-page report', () => {
  beforeAll(() => (document.elementFromPoint = () => null));
  it('draws the page as a tree, each part by its names, with its own words cut short', () => {
    document.body.innerHTML = '<div class="Root__main-view"><section data-testid="x" aria-label="Songs"><h1 class="t">A rather long title that goes on and on and on</h1></section></div>';
    const lines = treeOf(document.querySelector('.Root__main-view')!, { depth: 5 });
    expect(lines[0]).toMatch(/^div\.Root__main-view/);
    expect(lines[1]).toMatch(/^  section\[testid=x\]\[label=Songs\]/);
    expect(lines[2]).toMatch(/^    h1\.t .*"A rather long title that goes /);
    expect(lines[2]).not.toContain('on and on and on');
  });
  it('shows a long list by its first two, then how many more like them', () => {
    document.body.innerHTML = `<ol class="rows">${'<li class="row"><span>song</span></li>'.repeat(30)}</ol>`;
    const lines = treeOf(document.querySelector('.rows')!, { depth: 5 });
    expect(lines.filter((l) => /^\s*li\.row /.test(l)).length).toBe(2);
    expect(lines.some((l) => l.includes('+28 more like li.row'))).toBe(true);
  });
  it("leaves out an icon's drawing and stops at the depth asked", () => {
    document.body.innerHTML = '<div class="a"><svg><path d="M0 0"></path></svg><div class="b"><div class="c"><div class="d"></div></div></div></div>';
    const lines = treeOf(document.querySelector('.a')!, { depth: 2 });
    expect(lines.some((l) => l.includes('path'))).toBe(false);
    expect(lines.some((l) => l.includes('div.c'))).toBe(true);
    expect(lines.some((l) => l.includes('div.d'))).toBe(false);
  });
});
