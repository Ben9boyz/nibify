// compact's search for Spotify's own right-click menus (vendor accueil-core.js): each of Spotify's modules is looked at
// once, and only those that could hold a menu are started, so a right-click doesn't wait for it.
import { readFileSync } from 'node:fs';

const core = readFileSync('vendor/spicetify-compact/spicetify/Extensions/accueil-core.js', 'utf8');
const part = core.slice(core.indexOf('  let itemMenu;'), core.indexOf("  // nibify: when a playlist's right-click finds no menu, a short report"));

function search(factories: Record<string, any>) {
  const started: string[] = [];
  const req = Object.assign((id: string) => (started.push(id), factories[id]()), { m: factories });
  const window = { webpackChunkclient_web: { push: ([, , run]: any) => run(req) }, requestIdleCallback: () => 0 };
  const api = new Function('window', 'Spicetify', 'warn', 'setTimeout', 'console', `${part}\nreturn { findItemMenu, findTypeMenu };`)(window, {}, () => (e: unknown) => { throw e; }, () => 0, { warn() {} });
  return { ...api, started } as { findItemMenu(ms?: number): unknown; findTypeMenu(t: string): unknown; started: string[] };
}
const plain = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`m${i}`, () => ({ a: () => i })]));
const dispatcher = new Function('return {b:({item})=>{switch(item.type){case"playlist":return 1;case"album":return 2}}}');
const playlistMenu = new Function('return {c:function({uri:e,canView:t}){return SpecProvider({data:{uri:e}},"playlist",permissions)}}');

describe("the search for Spotify's right-click menus", () => {
  it('starts only what could be a menu, and nothing again on the next right-click', () => {
    const s = search({ ...plain(500), menu: playlistMenu });
    expect(s.findItemMenu()).toBeNull();
    expect(s.findTypeMenu('playlist')).toBeTypeOf('function');
    expect(s.started).toEqual(['menu']);
    s.findItemMenu();
    s.findTypeMenu('playlist');
    expect(s.started).toEqual(['menu']);
  });

  it('waits no longer than it is told, and goes on from there the next time', () => {
    let clock = 0;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock++);
    const s = search({ ...plain(4000), menu: dispatcher });
    expect(s.findItemMenu(40)).toBeNull();
    expect(clock).toBeLessThan(60);
    let more = 0;
    while (!s.findItemMenu(40)) more++;
    expect(more).toBeGreaterThan(2);
    expect(more).toBeLessThan(8);
    now.mockRestore();
  });

  it('finds one Spotify loads later, and one that could not start at first', () => {
    const modules: Record<string, any> = plain(10);
    const s = search(modules);
    expect(s.findItemMenu()).toBeNull();
    let ready = false;
    const late = () => {
      if (!ready) throw new Error('not yet');
      return dispatcher();
    };
    late.toString = () => '';
    modules.late = new Function('late', 'return () => { return late(); /* item .type){case "playlist" "album" */ }')(late);
    expect(s.findItemMenu()).toBeNull();
    ready = true;
    expect(s.findItemMenu()).toBeTypeOf('function');
  });
});
