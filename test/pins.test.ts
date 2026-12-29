// What the 2D view's pins take from a drag (vendor accueil's nibLift, nibPin).
import { readFileSync } from 'node:fs';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const cut = (a: string, b: string) => code.slice(code.indexOf(a), code.indexOf(b, code.indexOf(a)));
const lift = new Function(`${cut('const DRAG_TYPES', '// (how the last drag went')}\n  return nibLift;`)() as (dt: unknown) => string | null;
const dt = (held: Record<string, string>) => ({ types: Object.keys(held), getData: (t: string) => held[t] ?? '' });

it('an album, a playlist, an artist or a folder is something to pin; a song, or a pin being moved, is not', () => {
  expect(lift(dt({ 'text/uri-list': 'https://open.spotify.com/album/abc' }))).toBe('spotify:album:abc');
  expect(lift(dt({ 'application/x-spotify': 'spotify:playlist:p1', 'text/plain': 'https://open.spotify.com/playlist/p1?si=x' }))).toBe('spotify:playlist:p1');
  expect(lift(dt({ 'text/plain': 'spotify:user:me:folder:f1' }))).toBe('spotify:user:me:folder:f1');
  expect(lift(dt({ 'text/x-spotify-tracks': 'spotify:track:t', 'text/uri-list': 'https://open.spotify.com/track/t' }))).toBeNull();
  expect(lift(dt({ 'application/x-accueil-pin': 'spotify:album:abc' }))).toBeNull();
  expect(lift(dt({ 'text/plain': 'hello' }))).toBeNull();
  // (what it's in is named too: its address is what counts)
  expect(lift(dt({ 'text/html': 'spotify:artist:z', 'text/uri-list': 'https://open.spotify.com/album/abc' }))).toBe('spotify:album:abc');
});

it('dropped on a pin with both places taken it takes its place; else it is pinned as the right-click does; never twice', () => {
  const core = { readPins: () => ['spotify:playlist:a', 'accueil:liked', 'spotify:album:b'], setPins: vi.fn(), pinUri: vi.fn(), describe: async () => ({ name: 'New' }) };
  const notify = vi.fn();
  const pin = new Function('window', 'notify', 'tr', `const LIKED_PIN = 'accueil:liked', PIN_SLOTS = 2, moodOfPin = () => null; ${cut('const PIN_GROUPS', 'const TOP_RE')}
${cut('function nibPin', 'function PinHero')}\nreturn nibPin;`)({ AccueilCore: core }, notify, (s: string) => s) as (uri: string, target: unknown, found: unknown[]) => void;
  const both = [{ uri: 'spotify:playlist:a', type: 'playlist' }, { uri: 'spotify:album:b', type: 'album' }];
  pin('spotify:album:n', { uri: 'spotify:playlist:a', name: 'A' }, both);
  expect(core.setPins).toHaveBeenCalledWith(['spotify:album:n', 'accueil:liked', 'spotify:album:b']);
  pin('spotify:album:n', null, both);
  expect(core.pinUri).toHaveBeenCalledWith('spotify:album:n');
  pin('spotify:album:b', { uri: 'spotify:playlist:a', name: 'A' }, both);
  expect(core.setPins).toHaveBeenCalledTimes(1);
  expect(notify).toHaveBeenCalledWith('Déjà épinglé');
  // a saved pin that can't be found any more shows nowhere, so it gives its place up
  pin('spotify:album:n', null, both.slice(0, 1));
  expect(core.setPins).toHaveBeenLastCalledWith(['spotify:playlist:a', 'accueil:liked']);
});

it('while songs or an album are dragged the playlists are told; not for a playlist, and not once it is let go', () => {
  vi.useFakeTimers();
  // (its own window, so its listeners go with the test)
  const win = new EventTarget();
  new Function('window', cut('const DRAG_TYPES', '// Props de cible'))(win);
  const adding = () => document.body.classList.contains('nib-adding');
  const drag = (held: Record<string, string>) => {
    win.dispatchEvent(Object.assign(new Event('dragstart'), { dataTransfer: dt(held) }));
    vi.advanceTimersByTime(100);
  };
  const end = () => (win.dispatchEvent(new Event('dragend')), vi.advanceTimersByTime(100));
  drag({ 'text/x-spotify-tracks': 'spotify:track:t' });
  expect(adding()).toBe(true);
  end();
  expect(adding()).toBe(false);
  drag({ 'text/uri-list': 'https://open.spotify.com/album/abc' });
  expect(adding()).toBe(true);
  end();
  drag({ 'text/uri-list': 'https://open.spotify.com/playlist/abc' });
  expect(adding()).toBe(false);
  end();
  // let go before it had begun, or what was dragged went away under it
  win.dispatchEvent(Object.assign(new Event('dragstart'), { dataTransfer: dt({ 'text/x-spotify-tracks': 'spotify:track:t' }) }));
  end();
  expect(adding()).toBe(false);
  drag({ 'text/x-spotify-tracks': 'spotify:track:t' });
  win.dispatchEvent(new Event('pointermove'));
  expect(adding()).toBe(false);
  vi.useRealTimers();
});

it('a pin taken off comes back where it was, unless the pins have changed since', () => {
  const core = readFileSync('vendor/spicetify-compact/spicetify/Extensions/accueil-core.js', 'utf8');
  const part = core.slice(core.indexOf('  function unpinUri'), core.indexOf('  function isPinned'));
  let pins = ['a', 'b', 'c'];
  const make = new Function('readPins', 'writePins', 'accueilT', `${part}\nreturn unpinUri;`);
  const unpin = make(() => pins, (l: string[]) => (pins = l), (s: string) => s) as (uri: string) => void;
  const asked: any[] = [];
  const on = (e: Event) => void asked.push((e as CustomEvent).detail);
  window.addEventListener('nibify:undo', on);
  unpin('b');
  expect(pins).toEqual(['a', 'c']);
  asked[0].back();
  expect(pins).toEqual(['a', 'b', 'c']);
  unpin('nothing');
  expect(asked).toHaveLength(1);
  unpin('b');
  pins = ['a', 'c', 'd'];
  expect(() => asked[1].back()).toThrow();
  expect(pins).toEqual(['a', 'c', 'd']);
  window.removeEventListener('nibify:undo', on);
});

it('what was taken out of Later comes back where it was, under what was added since', () => {
  const core = readFileSync('vendor/spicetify-compact/spicetify/Extensions/accueil-core.js', 'utf8');
  const part = core.slice(core.indexOf('  const removeLater'), core.indexOf('  const inLater'));
  let later = ['a', 'b', 'c'].map((uri) => ({ uri }));
  const remove = new Function('readLater', 'writeLater', 'accueilT', `${part}\nreturn removeLater;`)(() => later, (l: typeof later) => (later = l), (s: string) => s) as (uris: string[]) => void;
  let back = () => {};
  const on = (e: Event) => void (back = (e as CustomEvent).detail.back);
  window.addEventListener('nibify:undo', on);
  remove(['a', 'c']);
  expect(later.map((i) => i.uri)).toEqual(['b']);
  later = [{ uri: 'new' }, ...later];
  back();
  expect(later.map((i) => i.uri)).toEqual(['new', 'a', 'b', 'c']);
  window.removeEventListener('nibify:undo', on);
});
