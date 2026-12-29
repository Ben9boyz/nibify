// The text over a Canvas video in Spotify's Now Playing panel: white, whatever the room.
import { overCanvas } from '../src/lib/overCanvas';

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

  it('what lies over it is white; one off the video stays the room’s; all go back when the video goes', () => {
    const $ = page();
    over = overCanvas();
    over.look($('video') as HTMLVideoElement);
    expect($('.nib-np-top').dataset.nibOver).toBe('dark');
    expect($('.nib-np-info').dataset.nibOver).toBe('dark');
    expect($('#lyrics').dataset.nibOver).toBe('dark');
    expect($('#queue').dataset.nibOver).toBeUndefined();
    expect($('.nib-np-info').style.getPropertyValue('--nib-ink')).not.toBe('');
    over.look(null);
    expect(document.querySelector('[data-nib-over]')).toBeNull();
    expect($('.nib-np-info').style.getPropertyValue('--nib-ink')).toBe('');
  });

  it('follows the panel as it scrolls', async () => {
    const $ = page();
    over = overCanvas();
    over.look($('video') as HTMLVideoElement);
    box($('video'), -700, 800);
    $('#lyrics').dispatchEvent(new Event('scroll'));
    await vi.waitFor(() => expect($('.nib-np-info').dataset.nibOver).toBeUndefined());
    expect($('.nib-np-top').dataset.nibOver).toBe('dark');
  });
});
