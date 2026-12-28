// The text over a Canvas video in Spotify's Now Playing panel: coloured by what the video shows behind it.
import { overCanvas, sideOf } from '../src/lib/overCanvas';

const box = (el: Element, top: number, height: number) => (el.getBoundingClientRect = () => ({ top, height, bottom: top + height, left: 0, right: 400, width: 400, x: 0, y: top }) as DOMRect);

function page() {
  document.body.innerHTML = `<div class="Root__right-sidebar"><div class="nib-np-top">Beatopia</div><video></video>
    <div class="nib-np-info">Lovesong</div><div class="nib-np-sections"><div id="lyrics"></div><div id="queue"></div></div></div>`;
  const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
  box($('video'), 0, 800);
  box($('.nib-np-top'), 10, 20);
  box($('.nib-np-info'), 500, 50);
  box($('#lyrics'), 560, 400);
  box($('#queue'), 980, 300);
  return $;
}

describe('text over the Canvas', () => {
  let over: ReturnType<typeof overCanvas>;
  afterEach(() => over?.stop());

  it('light text over dark, dark over bright, light when it can’t be told, and steady about the line', () => {
    expect([sideOf(0.02), sideOf(0.8), sideOf(null)]).toEqual(['dark', 'light', 'dark']);
    expect([sideOf(0.28, 'dark'), sideOf(0.28, 'light')]).toEqual(['dark', 'light']);
  });

  it('each part takes its own place’s side; one off the video stays the room’s; all go back when the video goes', () => {
    const $ = page();
    over = overCanvas(() => (from) => (from < 0.4 ? 0.9 : 0.03));
    over.look($('video') as HTMLVideoElement);
    expect($('.nib-np-top').dataset.nibOver).toBe('light');
    expect($('.nib-np-info').dataset.nibOver).toBe('dark');
    expect($('#lyrics').dataset.nibOver).toBe('dark'); // (half off its foot: whole, the video's side)
    expect($('#queue').dataset.nibOver).toBeUndefined();
    expect($('.nib-np-info').style.getPropertyValue('--nib-ink')).not.toBe($('.nib-np-top').style.getPropertyValue('--nib-ink'));
    over.look(null);
    expect(document.querySelector('[data-nib-over]')).toBeNull();
    expect($('.nib-np-info').style.getPropertyValue('--nib-ink')).toBe('');
  });

  it('follows the panel as it scrolls', async () => {
    const $ = page();
    over = overCanvas(() => () => 0.02);
    over.look($('video') as HTMLVideoElement);
    box($('video'), -700, 800);
    $('#lyrics').dispatchEvent(new Event('scroll'));
    await vi.waitFor(() => expect($('.nib-np-info').dataset.nibOver).toBeUndefined());
    expect($('.nib-np-top').dataset.nibOver).toBe('dark');
  });

  it('a video that can’t be read still gets light text', () => {
    const $ = page();
    over = overCanvas();
    over.look($('video') as HTMLVideoElement);
    expect($('.nib-np-info').dataset.nibOver).toBe('dark');
  });
});
