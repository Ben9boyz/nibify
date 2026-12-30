// The tabs over the 2D view: your playlists, albums, mixes, Discover, and podcasts (NibTabs in the vendored accueil/index.js).
import { readFileSync } from 'node:fs';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const cut = (a: string, b: string) => code.slice(code.indexOf(a), code.indexOf(b, code.indexOf(a)));
interface Tab { className: string; onClick: () => void; label: unknown; onDragEnter?: unknown }
const h = (type: string, props: object, ...kids: unknown[]) => (type === 'nav' ? (kids.flat() as Tab[]) : { ...props, label: kids[0] });
const NibTabs: (props: object) => Tab[] = new Function('h', 'tr', `${cut('const NEW_SECTIONS', 'const PODCAST_TABS')} ${cut('function NibTabs', 'function AccueilApp')} return NibTabs;`)(h, (s: string) => s);
const hold = { onDragEnter: () => {} };
const draw = (props: object) => {
  const onMusic = vi.fn();
  const onPodcasts = vi.fn();
  return { onMusic, onPodcasts, tabs: NibTabs({ main: 'music', on: 'playlists', later: 0, spring: { held: false, hold }, onMusic, onPodcasts, ...props }) };
};
const lit = (tabs: Tab[]) => tabs.filter((t) => t.className.includes('is-on')).map((t) => t.label);

it('Podcasts stands beside Discover, and opens podcasts', () => {
  const { tabs, onPodcasts, onMusic } = draw({});
  expect(tabs.map((t) => t.label)).toEqual(['Mes playlists', 'Mes albums', 'Mix pour moi', 'Découvrir', 'Podcasts']);
  expect(lit(tabs)).toEqual(['Mes playlists']);
  tabs.at(-1)!.onClick();
  expect(onPodcasts).toHaveBeenCalledTimes(1);
  expect(onMusic).not.toHaveBeenCalled();
});

it('there, only it is lit; every other tab leads back to the music, and a song can be held over My playlists', () => {
  const { tabs, onPodcasts, onMusic } = draw({ main: 'podcasts', on: 'albums', later: 2 });
  expect(lit(tabs)).toEqual(['Podcasts']);
  tabs.at(-1)!.onClick();
  expect(onPodcasts).not.toHaveBeenCalled();
  tabs[1]!.onClick();
  expect(onMusic).toHaveBeenCalledWith('albums', false);
  expect(tabs[0]!.className).toContain('nib-hold');
  expect(tabs[0]!.onDragEnter).toBe(hold.onDragEnter);
  expect(tabs).toHaveLength(6); // (« Plus tard » has something in it)
});
