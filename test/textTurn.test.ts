// The text in sight fading to the new room's colours with the background (src/lib/textTurn.ts).
import { apart, turnText } from '../src/lib/textTurn';

describe('how far apart two colours are', () => {
  it('reads both ways the browser writes them', () => {
    expect(apart('rgb(255, 255, 255)', 'rgb(0, 0, 0)')).toBe(765);
    expect(apart('color(srgb 1 1 1 / 0.5)', 'rgb(255, 255, 255)')).toBe(0);
    expect(apart('', 'rgb(0, 0, 0)')).toBe(0);
  });
});

describe('text turning with the room', () => {
  const began: { el: Element; from: unknown; ms: unknown }[] = [];
  beforeEach(() => {
    began.length = 0;
    Element.prototype.animate = function (this: Element, frames: unknown, time: unknown) {
      began.push({ el: this, from: (frames as { color: string }[])[0]!.color, ms: (time as { duration: number }).duration });
      return {} as Animation;
    } as never;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const top = this.id === 'far' ? 5000 : 10;
      return { left: 0, right: 50, width: 50, height: 20, top, bottom: top + 20 } as DOMRect;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (Element.prototype as { animate?: unknown }).animate;
  });

  it('fades what is in sight from the colour it had; not what is out of sight, nor what hardly changes', async () => {
    document.body.innerHTML = '<p id="a" style="color:rgb(255,255,255)">song</p><p id="same" style="color:rgb(200,80,40)">accent</p><p id="far" style="color:rgb(255,255,255)">below</p><p id="none"></p>';
    turnText(() => {
      for (const id of ['a', 'far']) document.getElementById(id)!.style.color = 'rgb(20, 10, 10)';
      document.getElementById('same')!.style.color = 'rgb(205, 82, 44)';
      document.documentElement.style.setProperty('--nib-ink', '#140a0a');
    }, 480, 'linear');
    // (the change itself is made at once)
    expect(document.getElementById('a')!.style.color).toBe('rgb(20, 10, 10)');
    await new Promise((r) => requestAnimationFrame(r));
    expect(began.map((b) => [b.el.id, b.from, b.ms])).toEqual([['a', 'rgb(255, 255, 255)', 480]]);
  });

  it('asks nothing of what lies in a part that is out of sight', () => {
    document.body.innerHTML = `<section id="far">${'<p class="deep">song</p>'.repeat(20)}</section><p id="a">song</p>`;
    turnText(() => {}, 480, 'linear');
    const asked = vi.mocked(Element.prototype.getBoundingClientRect).mock.contexts as Element[];
    expect(asked.some((el) => el.id === 'a')).toBe(true);
    expect(asked.some((el) => el.className === 'deep')).toBe(false);
  });

  it('reads nothing again when the room writes in the same colours, and nothing at all of what sleeps', async () => {
    document.body.innerHTML = '<div class="nib-asleep"><p class="deep">behind full screen</p></div><p id="a">song</p>';
    const read = vi.spyOn(window, 'getComputedStyle');
    turnText(() => {}, 480, 'linear');
    const once = read.mock.calls.length;
    await new Promise((r) => requestAnimationFrame(r));
    expect(read.mock.calls.length).toBe(once);
    expect(began).toEqual([]);
    expect((vi.mocked(Element.prototype.getBoundingClientRect).mock.contexts as Element[]).some((el) => el.className === 'deep')).toBe(false);
  });
});
