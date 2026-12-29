// What drops down under Spotify's search field, found by where it lies (its class names are scrambled).
import { searchDropReport, startSearchDrop } from '../src/lib/searchDrop';

const box = (el: Element, left: number, top: number, width: number, height: number) => vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, top, width, height));

describe('what drops down under the search', () => {
  let stop = () => {};
  const elementFromPoint = document.elementFromPoint;
  afterEach(() => {
    stop();
    document.elementFromPoint = elementFromPoint;
  });

  const open = () => {
    document.body.innerHTML =
      '<div class="main-globalNav-searchSection"><form><input /><div id="host"><div id="all"><div id="sheet"><div id="row"></div></div></div></div></form></div><div class="Root__main-view"><p id="page"></p></div><button id="nibify-dev-report"></button>';
    const at = (id: string) => document.getElementById(id)!;
    box(document.querySelector('input')!, 1016, 8, 530, 48);
    box(at('host'), 1016, 56, 530, 0);
    box(at('all'), 1016, 56, 530, 594);
    box(at('sheet'), 1016, 56, 530, 398);
    box(at('row'), 1024, 64, 514, 64);
    return at;
  };

  it('is marked whole, not only the shorter sheet its first rows lie on, and the Report says what it was', () => {
    const at = open();
    document.elementFromPoint = () => at('row');
    stop = startSearchDrop();
    document.querySelector('input')!.focus();
    expect(at('all').classList.contains('nib-search-drop')).toBe(true);
    expect(document.querySelectorAll('.nib-search-drop')).toHaveLength(1);
    expect(searchDropReport()).toContain('(this one)');
  });

  it('is found when it opens a moment later, and never taken for the page behind', async () => {
    const at = open();
    document.elementFromPoint = () => at('page');
    stop = startSearchDrop();
    document.querySelector('input')!.focus();
    expect(document.querySelector('.nib-search-drop')).toBeNull();
    document.elementFromPoint = () => at('row');
    at('row').append('Pixies');
    await vi.waitFor(() => expect(at('all').classList.contains('nib-search-drop')).toBe(true));
  });

  it("keeps the shorter sheet inside it clear as Spotify draws it again while you type", async () => {
    const at = open();
    for (const id of ['all', 'sheet']) Object.defineProperties(at(id), { clientWidth: { value: 530 }, clientHeight: { value: 398 } });
    document.elementFromPoint = () => at('row');
    stop = startSearchDrop();
    document.querySelector('input')!.focus();
    expect(at('sheet').classList.contains('nib-search-in')).toBe(true);
    at('sheet').className = '';
    at('row').append('Pix');
    await vi.waitFor(() => expect(at('sheet').classList.contains('nib-search-in')).toBe(true));
  });

  it('has the Report and Lag buttons step aside while the field is typed in', () => {
    const at = open();
    document.elementFromPoint = () => null;
    stop = startSearchDrop();
    document.querySelector('input')!.focus();
    expect(at('nibify-dev-report').classList.contains('nib-aside')).toBe(true);
    document.querySelector('input')!.blur();
    expect(at('nibify-dev-report').classList.contains('nib-aside')).toBe(false);
  });
});
