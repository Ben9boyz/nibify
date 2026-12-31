// The room's colour on the page: it follows the playing cover (or the clock), as --nib-* tokens on the root.
import { flushSync } from 'svelte';
import type { CoverTone } from '../src/lib/ground';
import { contrast } from '../src/lib/ground';
import { accentOnNibify, chosenTone, holdDark, roomFor, roomSettings, setAccent, setBackground, setRoomScheme, SPOTIFY_GREEN, startRoom } from '../src/lib/room.svelte';
import { setCoverGlow } from '../src/lib/settings.svelte';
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
  await Promise.resolve();
  flushSync();
};

let stop: () => void = () => {};
beforeEach(() => {
  localStorage.clear();
  setBackground('album');
  setAccent('album');
  setRoomScheme('auto');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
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
  it('is dark round a Canvas, whatever the cover, and goes back when it is gone', async () => {
    const spotify = begin();
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    vi.advanceTimersByTime(2000);
    await settle();
    expect(root.dataset.ground).toBe('light');
    holdDark(true);
    vi.advanceTimersByTime(1000);
    await settle();
    expect(root.dataset.ground).toBe('dark');
    expect(contrast(token('--nib-ink'), token('--nib-room'))).toBeGreaterThan(4.5);
    holdDark(false);
    vi.advanceTimersByTime(1000);
    await settle();
    expect(root.dataset.ground).toBe('light');
  });

  it("its quiet text reads where the cover shows through, and goes back when the cover isn't behind it", async () => {
    const spotify = createFakeSpotify();
    setRoomScheme('dark');
    stop = startRoom(spotify, { colours: async () => ({ tone: CREAM, palette: null, blur: 'data:image/webp;base64,AAAA', shows: ['#ffffff', '#c0a080'] }), hour: () => 13 });
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    vi.advanceTimersByTime(0);
    await settle();
    const over = token('--nib-muted');
    expect(parseInt(token('--nib-veil'))).toBeGreaterThan(45);
    setCoverGlow(false);
    flushSync();
    expect(token('--nib-veil')).toBe('');
    expect(token('--nib-muted')).not.toBe(over);
    setCoverGlow(true);
    flushSync();
    expect(token('--nib-muted')).toBe(over);
  });

  it('wears the playing cover, blurred, behind it (as in full screen), unless Tune the room says none', async () => {
    const spotify = createFakeSpotify();
    stop = startRoom(spotify, { colours: async () => ({ tone: CREAM, palette: null, blur: 'data:image/webp;base64,AAAA' }), hour: () => 13 });
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    // effects run after microtasks; advance to let the overlay be created
    vi.advanceTimersByTime(0);
    await settle();
    expect(root.style.getPropertyValue('--nib-cover')).toBe('url("data:image/webp;base64,AAAA")');
    setCoverGlow(false);
    flushSync();
    vi.advanceTimersByTime(0);
    await settle();
    expect(root.style.getPropertyValue('--nib-cover')).toBe('');
    // (the blur is its own setting: on Spotify's colours, the cover is still behind)
    setCoverGlow(true);
    setBackground('spotify');
    flushSync();
    vi.advanceTimersByTime(0);
    await settle();
    expect(root.style.getPropertyValue('--nib-cover')).toBe('url("data:image/webp;base64,AAAA")');
  });

  // (finding the text in sight took 40 to 75 ms of every new record, the owner's Report, though it hardly changed)
  it('looks for the text to fade only where the ink changes: not from one dark record to another', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 16));
    vi.stubGlobal('cancelAnimationFrame', clearTimeout);
    const looks = vi.spyOn(document, 'createTreeWalker');
    const spotify = createFakeSpotify();
    const tones: Record<string, CoverTone> = { night: NIGHT, dusk: { main: '#1c1420', accent: '#8040a0', light: 0.1 }, cream: CREAM };
    stop = startRoom(spotify, { colours: async (url) => ({ tone: tones[url]!, palette: null, blur: `data:image/webp;base64,${url}` }), hour: () => 13 });
    const play = async (cover: string) => {
      spotify.play([withCover(cover, cover)], null);
      await settle();
      vi.advanceTimersByTime(0);
      await settle();
    };
    // (nor at the first one of all, as Spotify starts, however light: the window is still being built)
    await play('cream');
    vi.advanceTimersByTime(20);
    await settle();
    expect(root.style.getPropertyValue('--nib-cover')).toContain('cream');
    expect(looks).not.toHaveBeenCalled();
    await play('night');
    vi.advanceTimersByTime(20);
    await settle();
    looks.mockClear();
    await play('dusk');
    expect(root.style.getPropertyValue('--nib-cover')).toContain('dusk');
    expect(looks).not.toHaveBeenCalled();
    await play('cream');
    // (once what Spotify changes for the song has been drawn: before, the window was laid out twice)
    expect(looks).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    await settle();
    expect(looks).toHaveBeenCalled();
    expect(root.style.getPropertyValue('--nib-cover')).toContain('cream');
    looks.mockRestore();
    vi.unstubAllGlobals();
  });

  it("takes a light cover's colour: a light room, dark text", async () => {
    const spotify = begin();
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    expect(root.dataset.ground).toBe('light');
    expect(token('--nib-room')).toMatch(/^#/);
    expect(token('--nib-ink')).toMatch(/^#[0-3]/); // dark ink
  });

  it("also gives a dark-held room for Spotify's own panels (made for dark), in the cover's colours", async () => {
    const spotify = begin();
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    expect(root.dataset.ground).toBe('light');
    const dark = token('--nib-dark-room');
    expect(dark).toMatch(/^#/);
    expect(contrast(dark, '#ffffff')).toBeGreaterThanOrEqual(7); // Spotify's white text reads on it
    expect(token('--nib-dark-panel')).toMatch(/^#/);
  });

  it("follows the next song's cover", async () => {
    const spotify = begin();
    spotify.play([withCover('Rumours', 'cover:cream'), withCover('AM', 'cover:night')], null);
    await settle();
    spotify.next();
    await settle();
    expect(root.dataset.ground).toBe('dark');
  });

  it("catches up when Spotify tells of the new song before its data has it (the room lagged a song behind)", async () => {
    const spotify = createFakeSpotify();
    // Spotify's songchange fires while Player.data still holds the last song: here, the event comes too early
    const stale = { ...spotify, onSongChange: () => () => {} }; // (no event lands in time)
    stop = startRoom(stale, { colours: async (url) => ({ tone: TONES[url] ?? null, palette: null }), hour: () => 13 });
    spotify.play([withCover('AM', 'cover:night'), withCover('Rumours', 'cover:cream')], null);
    vi.advanceTimersByTime(1000);
    await settle();
    expect(root.dataset.ground).toBe('dark');
    spotify.next();
    vi.advanceTimersByTime(1000);
    await settle();
    expect(root.dataset.ground).toBe('light');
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

  it("nibify's own room, lit by the clock, when told to, and remembers it", async () => {
    const spotify = begin(23);
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    setBackground('nibify');
    await settle();
    expect(root.dataset.ground).toBeUndefined();
    expect(token('--nib-bg')).toBe('#0f0d0c'); // the night's ground
    expect(root.dataset.light).toBe('night');
    expect(JSON.parse(localStorage.getItem('nibify:settings')!)).toMatchObject({ background: 'nibify', scheme: 'auto' });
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

  it("reads the saved setting (an old 'follows the clock' is nibify's own room), and survives a broken one", async () => {
    const { loadSettings } = await import('../src/lib/room.svelte');
    localStorage.setItem('nibify:settings', '{"room":"clock"}');
    expect(loadSettings().background).toBe('nibify');
    localStorage.setItem('nibify:settings', '{"background":"custom","backgroundColour":"#AA3300","accent":"custom","accentColour":"nope"}');
    expect(loadSettings()).toMatchObject({ background: 'custom', backgroundColour: '#aa3300', accent: 'custom', accentColour: '#d6a84e' });
    localStorage.setItem('nibify:settings', 'not json');
    expect(loadSettings().background).toBe('album');
    expect(roomSettings.background).toBe('album');
  });

  it("Spotify's colours: near-black, and its green for the accent", async () => {
    const spotify = begin();
    setBackground('spotify');
    setAccent('spotify');
    spotify.play([withCover('Rumours', 'cover:cream')], null);
    await settle();
    expect(root.dataset.ground).toBe('dark');
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(token('--nib-room').slice(i, i + 2), 16));
    expect(Math.max(r!, g!, b!)).toBeLessThan(40);
    const [ar, ag, ab] = [1, 3, 5].map((i) => parseInt(token('--nib-brass').slice(i, i + 2), 16));
    expect(ag!).toBeGreaterThan(ar! + 60);
    expect(ag!).toBeGreaterThan(ab! + 30);
  });

  it('your own colour, and your own accent, kept as you picked them', async () => {
    const spotify = begin();
    setBackground('custom', '#1e3a8a');
    setAccent('custom', '#ff8800');
    spotify.play([withCover('AM', 'cover:night')], null);
    await settle();
    expect(root.dataset.ground).toBe('dark');
    const [r, , b] = [1, 3, 5].map((i) => parseInt(token('--nib-room').slice(i, i + 2), 16));
    expect(b!).toBeGreaterThan(r!);
    expect(JSON.parse(localStorage.getItem('nibify:settings')!)).toMatchObject({ backgroundColour: '#1e3a8a', accentColour: '#ff8800' });
  });

  it("an accent of your own on nibify's own room changes only the accent", async () => {
    begin();
    setBackground('nibify');
    setAccent('spotify');
    await settle();
    expect(root.dataset.ground).toBeUndefined();
    expect(token('--nib-brass')).toBe(accentOnNibify(roomSettings)!.accent);
    setAccent('album');
    await settle();
    expect(token('--nib-brass')).toBe('');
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
        // (a coloured accent in a light room: 3:1, as bars and outlines need, so it keeps the record's colour)
        const [r, gr, b] = [1, 3, 5].map((i) => parseInt(g.accent.slice(i, i + 2), 16));
        const coloured = Math.max(r!, gr!, b!) - Math.min(r!, gr!, b!) >= 8;
        expect(contrast(g.accent, back)).toBeGreaterThanOrEqual(scheme === 'light' && coloured ? 3 : 4.5);
      }
      expect(contrast(g.onAccent, g.accent)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("held light, a mostly black cover still takes its colour: the tint comes from its liveliest one", () => {
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const red = roomFor({ main: '#141210', accent: '#c0302a', light: 0.1 }, 'light')!.ground;
    const blue = roomFor({ main: '#141210', accent: '#2a50c0', light: 0.1 }, 'light')!.ground;
    expect(rgb(red)[0]! - rgb(red)[2]!).toBeGreaterThan(12);
    expect(rgb(blue)[2]! - rgb(blue)[0]!).toBeGreaterThan(12);
    // held dark too
    const darkRed = roomFor({ main: '#e8e6e4', accent: '#c0302a', light: 0.9 }, 'dark')!.ground;
    expect(rgb(darkRed)[0]! - rgb(darkRed)[2]!).toBeGreaterThan(6);
  });

  it('dynamic: the cover decides, and no cover is the clock', () => {
    expect(roomFor(CREAM, 'auto')!.scheme).toBe('light');
    expect(roomFor(NIGHT, 'auto')!.scheme).toBe('dark');
    expect(roomFor(null, 'auto')).toBeNull();
  });
});

describe('chosenTone: the cover, and what Tune the room says', () => {
  const base = { backgroundColour: '#336699', accentColour: '#ff0000', scheme: 'auto' as const };
  it('album: the cover as it is; nothing playing, nibify’s own', () => {
    expect(chosenTone(CREAM, { ...base, background: 'album', accent: 'album' })).toEqual(CREAM);
    expect(chosenTone(null, { ...base, background: 'album', accent: 'album' })).toBeNull();
  });
  it("the album's accent on another background; a picked one over the album", () => {
    expect(chosenTone(CREAM, { ...base, background: 'custom', accent: 'album' })).toMatchObject({ main: '#336699', accent: CREAM.accent });
    expect(chosenTone(CREAM, { ...base, background: 'album', accent: 'spotify' })).toMatchObject({ main: CREAM.main, accent: SPOTIFY_GREEN });
    expect(chosenTone(null, { ...base, background: 'spotify', accent: 'custom' })).toMatchObject({ accent: '#ff0000' });
  });
  it("Spotify's held light is near-white", () => {
    expect(roomFor(chosenTone(null, { ...base, scheme: 'light', background: 'spotify', accent: 'spotify' }), 'light')!.scheme).toBe('light');
  });
});

describe("a page in its own cover's room", () => {
  it('wears its own cover, blurred, as its background, unless Tune the room says none', async () => {
    const { ownRoom, paintOwn, roomSettings } = await import('../src/lib/room.svelte');
    const read = async () => ({ tone: { main: '#f0d0dc', accent: '#d04070', light: 0.8 }, palette: null, blur: 'data:image/webp;base64,AAA' });
    const own = (await ownRoom('pic:drive', read))!;
    expect(own.vars['--nib-page-cover']).toBe('url("data:image/webp;base64,AAA")');
    const page = document.createElement('div');
    paintOwn(page, own);
    expect(page.style.getPropertyValue('--nib-page-cover')).toContain('data:image');
    paintOwn(page, null);
    expect(page.style.getPropertyValue('--nib-page-cover')).toBe('');
    const was = roomSettings.coverGlow;
    roomSettings.coverGlow = false;
    expect((await ownRoom('pic:drive', read))!.vars['--nib-page-cover']).toBeUndefined();
    roomSettings.coverGlow = was;
  });
});

describe("a page's own room, read ahead", () => {
  it("is read again once the page's own picture loads, after one that couldn't be read", async () => {
    const { warmPage, pageRoomNow } = await import('../src/lib/room.svelte');
    const coverColours = await import('../src/lib/coverColours');
    const spy = vi.spyOn(coverColours, 'coverColours');
    spy.mockResolvedValueOnce(null).mockResolvedValueOnce({ tone: CREAM, palette: ['#000000', '#c0392b', '#ffffff'], blur: 'data:image/webp;base64,B' });
    expect(await warmPage('spotify:playlist:p', 'pic:placeholder')).toBeNull();
    // (the same picture isn't tried over and over)
    expect(await warmPage('spotify:playlist:p', 'pic:placeholder')).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
    const room = await warmPage('spotify:playlist:p', 'pic:loaded');
    expect(room?.vars['--nib-page-cover']).toContain('data:image');
    expect(pageRoomNow('spotify:playlist:p')).toBe(room);
    spy.mockRestore();
  });
});

describe("what the page's own picture came to, for the page report", () => {
  it("says whether the picture couldn't be read, was read without a blur, or gave one", async () => {
    const { warmPage, pageReadNow } = await import('../src/lib/room.svelte');
    const coverColours = await import('../src/lib/coverColours');
    const spy = vi.spyOn(coverColours, 'coverColours');
    expect(pageReadNow('spotify:playlist:r')).toBeNull();
    spy.mockResolvedValueOnce(null);
    await warmPage('spotify:playlist:r', 'https://mosaic.scdn.co/640/abc');
    expect(pageReadNow('spotify:playlist:r')).toEqual({ host: 'mosaic.scdn.co', read: 'unreadable' });
    spy.mockResolvedValueOnce({ tone: CREAM, palette: null, blur: null });
    await warmPage('spotify:playlist:r', 'https://i.scdn.co/image/def');
    expect(pageReadNow('spotify:playlist:r')).toEqual({ host: 'i.scdn.co', read: 'no blur' });
    spy.mockResolvedValueOnce({ tone: CREAM, palette: null, blur: 'data:image/webp;base64,C' });
    await warmPage('spotify:playlist:s', 'https://i.scdn.co/image/ghi');
    expect(pageReadNow('spotify:playlist:s')).toEqual({ host: 'i.scdn.co', read: 'blur' });
    spy.mockRestore();
  });
});

describe("Spotify's black stays black", () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const greyish = (h: string) => Math.max(...rgb(h)) - Math.min(...rgb(h)) <= 6;
  it.each(['auto', 'dark', 'light'] as const)('held %s, its green accent never tints the room', (scheme) => {
    const s = { background: 'spotify' as const, backgroundColour: '#000000', accent: 'spotify' as const, accentColour: '#000000', scheme };
    const tone = chosenTone({ main: '#c0302a', accent: '#c0302a', light: 0.4 }, s)!;
    for (const g of [roomFor(tone, scheme, s)!, roomFor(tone, 'dark', s)!]) {
      expect(greyish(g.ground)).toBe(true);
      expect(greyish(g.surface)).toBe(true);
    }
    // (near-black, as Spotify's own)
    expect(Math.max(...rgb(roomFor(tone, 'dark', s)!.ground))).toBeLessThan(0x30);
  });
});

describe('the live background', () => {
  it('is on until it is switched off, moves only while music plays, and stands aside for the search page', async () => {
    const { liveNow, setCoverMoves } = await import('../src/lib/settings.svelte');
    expect(liveNow()).toBe(true);
    setCoverMoves(false);
    setCoverGlow(true);
    const top = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'Root__top-container' }));
    const moves: { playState: string }[] = [];
    const real = Element.prototype.animate;
    Element.prototype.animate = function () {
      const m = { playState: 'idle', currentTime: 0, play: () => void (m.playState = 'running'), pause: () => void (m.playState = 'paused'), cancel() {}, finished: new Promise(() => {}) };
      moves.push(m);
      return m as unknown as Animation;
    };
    try {
      const spotify = createFakeSpotify();
      stop = startRoom(spotify, { colours: async () => ({ tone: NIGHT, palette: null, blur: 'data:image/webp;base64,A' }), hour: () => 13 });
      spotify.play([withCover('a', 'cover:night')], null);
      await settle();
      const states = () => moves.slice(0, 2).map((m) => m.playState);
      expect([root.dataset.nibDance, ...states()]).toEqual([undefined, 'paused', 'paused']);
      expect(top.querySelectorAll('.nib-dance > i')).toHaveLength(2);
      setCoverMoves(true);
      flushSync();
      expect([root.dataset.nibDance, ...states()]).toEqual(['on', 'running', 'running']);
      spotify.togglePlay();
      expect(states()).toEqual(['paused', 'paused']);
      spotify.navigate('/search');
      flushSync();
      expect(root.dataset.nibDance).toBe('search');
    } finally {
      setCoverMoves(false);
      Element.prototype.animate = real;
      top.remove();
    }
  });

  it('flows the more the faster the song is, and never swells with it', async () => {
    const { dance, danceAt, danceBy, danceReport } = await import('../src/lib/dance');
    const made: { playbackRate: number }[] = [];
    const real = Element.prototype.animate;
    Element.prototype.animate = function () {
      const m = { playState: 'idle', playbackRate: 1, currentTime: 0, play() {}, pause() {}, cancel() {} };
      made.push(m);
      return m as unknown as Animation;
    };
    const stopIt = dance(document.createElement('div'));
    try {
      danceAt(165);
      expect(made.map((m) => m.playbackRate.toFixed(2))).toEqual(['1.84', '1.84']);
      expect(danceReport()).toContain('165 beats');
      // (not known: the steady one again)
      danceAt(null);
      expect(made[0]!.playbackRate).toBe(1);
      // (Settings’ slider: from barely to strong, and never so fast that it flickers)
      danceBy(0);
      expect(made[0]!.playbackRate).toBe(0.25);
      danceBy(100);
      danceAt(180);
      expect(made[0]!.playbackRate).toBe(4);
      expect(danceReport()).toContain('strength 100');
    } finally {
      danceBy(50);
      danceAt(null);
      stopIt();
      Element.prototype.animate = real;
    }
  });
});

describe('Aurora', () => {
  const RED: CoverTone = { main: '#5a1010', accent: '#d03020', light: 0.2 };
  const aurora = { ...roomSettings, look: 'midnight' as const, scheme: 'dark' as const };
  const room = (cover: CoverTone | null, s: typeof aurora) => roomFor(chosenTone(cover, s), s.scheme, s)!;
  const red = (c: string) => parseInt(c.slice(1, 3), 16) > parseInt(c.slice(3, 5), 16) + 40;

  it('takes its accent from the album, readable on its own ground, by day too', () => {
    const own = room(null, aurora);
    expect(red(own.accent)).toBe(false);
    for (const scheme of ['dark', 'light'] as const) {
      const g = room(RED, { ...aurora, scheme: scheme as 'dark' });
      expect(red(g.accent)).toBe(true);
      expect(g.ground).toBe(room(null, { ...aurora, scheme: scheme as 'dark' }).ground);
      expect(contrast(g.accent, g.ground)).toBeGreaterThan(3);
    }
  });

  it('keeps its own for a grey cover; and no other theme goes by the album', () => {
    expect(room({ main: '#222222', accent: '#888888', light: 0.2 }, aurora).accent).toBe(room(null, aurora).accent);
    const forest = { ...aurora, look: 'forest' as never };
    expect(room(RED, forest)).toEqual(room(null, forest));
  });
});
