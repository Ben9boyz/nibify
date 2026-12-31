// The live background goes on through full screen (src/lib/dance.ts): one picture, moved from the window to there and back.
import { loadSettings, liveNow, setCoverMoves, setLook, settings } from '../src/lib/settings.svelte';

const painters: { floor: HTMLElement; canvas: HTMLElement; stop: ReturnType<typeof vi.fn> }[] = [];
vi.mock('../src/lib/live', () => ({
  liveWhere: () => '',
  painter: (floor: HTMLElement) => {
    const canvas = floor.appendChild(document.createElement('canvas'));
    const p = { floor, canvas, size: [1600, 900], show: async () => {}, draw: vi.fn(), ready: () => true, less: () => false, stop: vi.fn(() => canvas.remove()), into: (to: HTMLElement) => to.appendChild(canvas) };
    painters.push(p);
    return p;
  },
}));
import { dance, danceBack, danceOf } from '../src/lib/dance';

const has = (el: HTMLElement) => [...el.querySelectorAll('canvas')].map((c) => (c === painters[0]!.canvas ? 'live' : 'still'));

it('one picture goes to full screen and back, each keeping a still one while the other has it', async () => {
  const [home, full] = [document.createElement('div'), document.createElement('div')];
  danceOf({ theme: 'jazz', picture: '', room: '#102030', veil: 0.4, flow: 1 });
  const offHome = dance(home);
  await new Promise((r) => setTimeout(r));
  expect(has(home)).toEqual(['live']);
  const offFull = dance(full);
  expect(has(full)).toEqual(['live']);
  expect(has(home)).toEqual(['still']);
  expect(full.dataset.live).toBe('');
  danceBack();
  expect(has(home)).toEqual(['live']);
  expect(has(full)).toEqual(['still']);
  offFull();
  expect(has(home)).toEqual(['live']);
  expect(painters).toHaveLength(1);
  expect(painters[0]!.stop).not.toHaveBeenCalled();
  // (gone without a goodbye: the window has it back all the same)
  dance(full)();
  expect(has(home)).toEqual(['live']);
  danceOf(null);
  expect(home.querySelector('canvas')).toBeNull();
  offHome();
});

it('every look moves by itself but Liquid Glass, which has to be asked; each remembers its own', () => {
  localStorage.clear();
  loadSettings();
  for (const look of ['album', 'forest', 'paper', 'dune'] as const) {
    setLook(look);
    expect(liveNow()).toBe(true);
  }
  setLook('midnight');
  expect(liveNow()).toBe(true);
  setCoverMoves(false);
  expect(liveNow()).toBe(false);
  setLook('glass');
  expect(liveNow()).toBe(false);
  setCoverMoves(true);
  expect(liveNow()).toBe(true);
  loadSettings();
  expect(liveNow()).toBe(true);
  setLook('midnight');
  expect(liveNow()).toBe(false);
  expect(settings.liveBy).toEqual({ midnight: false, glass: true });
});

it('the old switch for every look at once counts for nothing, and Glass has to be asked again', () => {
  const load = (saved: object) => (localStorage.setItem('nibify:settings', JSON.stringify(saved)), loadSettings());
  // (what each was before: one switch for all, and Glass live by it)
  const s = load({ look: 'glass', coverMoves: true, liveBy: { glass: true, tide: true } });
  expect(s.liveBy).toEqual({ tide: true });
  expect(load({ ...s, liveBy: { glass: true } }).liveBy).toEqual({ glass: true });
});
