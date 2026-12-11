// The room's colour on the page: it follows the playing cover (or the clock), as --nib-* tokens on the root.
import { flushSync } from 'svelte';
import type { CoverTone } from '../src/lib/ground';
import { contrast } from '../src/lib/ground';
import { roomFor, roomSettings, setRoomFollows, setRoomScheme, startRoom } from '../src/lib/room.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const withCover = (name: string, coverUrl: string) => ({ ...fakeTrack(name), coverUrl });
const CREAM: CoverTone = { main: '#efe6d6', accent: '#c0392b', light: 0.85 };
const NIGHT: CoverTone = { main: '#101010', accent: '#101010', light: 0.05 };
const TONES: Record<string, CoverTone> = { 'cover:cream': CREAM, 'cover:night': NIGHT };

const root = document.documentElement;
const token = (k: string) => root.style.getPropertyValue(k);
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
  flushSync();
};

let stop: () => void = () => {};
beforeEach(() => {
  localStorage.clear();
  setRoomFollows('record');
  setRoomScheme('auto');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

function begin(hour = 13) {
  const spotify = createFakeSpotify();
  stop = startRoom(spotify, { colours: async (url) => ({ tone: TONES[url] ?? null, palette: null }), hour: () => hour });
  return spotify;
}

describe('the room', () => {
  it("takes a light cover's colour: a light room, dark text", async () => {
    const spotify = begin();
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    expect(root.dataset.ground).toBe('light');
    expect(token('--nib-room')).toMatch(/^#/);
    expect(token('--nib-ink')).toMatch(/^#[0-3]/); // dark ink
  });

  it("follows the next song's cover", async () => {
    const spotify = begin();
    spotify.play([withCover('Rumours', 'cover:cream'), withCover('AM', 'cover:night')], null);
    await settle();
    spotify.next();
    await settle();
    expect(root.dataset.ground).toBe('dark');
  });

  it("holds the last record's room for a moment when no song is reported (the gap between songs), then gives it back", async () => {
    const spotify = begin();
    spotify.play([withCover('Rumours', 'cover:cream'), fakeTrack('No cover')], null);
    await settle();
    spotify.next();
    await settle();
    expect(root.dataset.ground).toBe('light'); // no flash
    vi.advanceTimersByTime(1600);
    await settle();
    expect(root.dataset.ground).toBeUndefined();
    expect(token('--nib-room')).toBe('');
  });

  it('follows the clock when told to, and remembers it', async () => {
    const spotify = begin(23);
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    setRoomFollows('clock');
    await settle();
    expect(root.dataset.ground).toBeUndefined();
    expect(token('--nib-bg')).toBe('#0f0d0c'); // the night's ground
    expect(root.dataset.light).toBe('night');
    expect(JSON.parse(localStorage.getItem('nibify:settings')!)).toEqual({ room: 'clock', scheme: 'auto' });
  });

  it('lights the room by the clock under a record too, and hands every token back when stopped', async () => {
    const spotify = begin(13);
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    expect(token('--nib-bg')).toBe('#292420');
    stop();
    expect(token('--nib-bg')).toBe('');
    expect(token('--nib-ink')).toBe('');
    expect(root.dataset.light).toBeUndefined();
  });

  it('reads the saved setting, and survives a broken one', async () => {
    localStorage.setItem('nibify:settings', '{"room":"clock"}');
    const { loadSettings } = await import('../src/lib/room.svelte');
    expect(loadSettings().room).toBe('clock');
    localStorage.setItem('nibify:settings', 'not json');
    expect(loadSettings().room).toBe('record');
    expect(roomSettings.room).toBe('record');
  });

  it('always light: a dark cover still gives a light room, in its own colour', async () => {
    const spotify = begin();
    setRoomScheme('light');
    spotify.play([withCover('AM', 'cover:night')], null);
    await settle();
    expect(root.dataset.ground).toBe('light');
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).scheme).toBe('light');
  });

  it('always dark: a cream cover gives a dark room', async () => {
    const spotify = begin();
    setRoomScheme('dark');
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    expect(root.dataset.ground).toBe('dark');
  });

  it('always light with no record (or following the clock): a cream room', async () => {
    begin();
    setRoomScheme('light');
    await settle();
    expect(root.dataset.ground).toBe('light');
    setRoomScheme('auto');
    await settle();
    expect(root.dataset.ground).toBeUndefined();
  });
});

describe('a forced light or dark room stays readable on any cover', () => {
  const tones: CoverTone[] = [];
  for (const main of ['#efe6d6', '#101010', '#1e50c8', '#808080', '#f0d228', '#c81e78', '#ffffff', '#000000'])
    for (const light of [0, 0.3, 0.59, 0.6, 0.8, 1]) tones.push({ main, light, accent: main });
  it.each(['light', 'dark'] as const)('always %s', (scheme) => {
    // (always dark with no cover is the clock's room, dark already)
    for (const tone of scheme === 'light' ? [...tones, null] : tones) {
      const g = roomFor(tone, scheme)!;
      expect(g.scheme).toBe(scheme);
      for (const back of [g.ground, g.surface, g.raised]) {
        expect(contrast(g.ink, back)).toBeGreaterThanOrEqual(7);
        expect(contrast(g.muted, back)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(g.accent, back)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('dynamic: the cover decides, and no cover is the clock', () => {
    expect(roomFor(CREAM, 'auto')!.scheme).toBe('light');
    expect(roomFor(NIGHT, 'auto')!.scheme).toBe('dark');
    expect(roomFor(null, 'auto')).toBeNull();
  });
});
