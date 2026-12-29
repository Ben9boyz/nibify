// The whole-page report (the Report button at the top, while nibify is being made): Spotify's page as it is now, as
// a tree, short enough to paste.
import { drawnBy } from '../src/lib/drawnBy';
import { startWholeReport, treeOf, wholeReport, nameless } from '../src/lib/devreport';
import { createFakeSpotify } from '../src/spotify/fake';

describe('the whole-page report', () => {
  beforeAll(() => (document.elementFromPoint = () => null));
  it('says whether the graphics card draws Spotify, or the processor', () => {
    const asked = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    const card = (name: string) => {
      const lose = vi.fn();
      asked.mockReturnValue({ getExtension: (n: string) => (n === 'WEBGL_lose_context' ? { loseContext: lose } : { UNMASKED_RENDERER_WEBGL: 1 }), getParameter: () => name } as never);
      return lose;
    };
    const lose = card('ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 Direct3D11)');
    expect(drawnBy()).toBe('the graphics card, ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 Direct3D11)');
    expect(lose).toHaveBeenCalled(); // (given back: the 3D view needs one of the few there are)
    card('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)');
    expect(drawnBy()).toContain('the PROCESSOR');
    asked.mockReturnValue(null);
    expect(drawnBy()).toContain('the PROCESSOR');
    asked.mockRestore();
  });
  it('draws the page as a tree, each part by its names, with its own words cut short', () => {
    document.body.innerHTML = '<div class="Root__main-view"><section data-testid="x" aria-label="Songs"><h1 class="t">A rather long title that goes on and on and on</h1></section></div>';
    const lines = treeOf(document.querySelector('.Root__main-view')!, { depth: 5 });
    expect(lines[0]).toMatch(/^div\.Root__main-view/);
    expect(lines[1]).toMatch(/^  section\[testid=x\]\[label=Songs\]/);
    expect(lines[2]).toMatch(/^    h1\.t .*"A rather long title that goes /);
    expect(lines[2]).not.toContain('on and on and on');
  });
  it('shows a long list by its first two, then how many more like them', () => {
    document.body.innerHTML = `<ol class="rows">${'<li class="row"><span>song</span></li>'.repeat(30)}</ol>`;
    const lines = treeOf(document.querySelector('.rows')!, { depth: 5 });
    expect(lines.filter((l) => /^\s*li\.row /.test(l)).length).toBe(2);
    expect(lines.some((l) => l.includes('+28 more like li.row'))).toBe(true);
  });
  it("leaves out an icon's drawing and stops at the depth asked", () => {
    document.body.innerHTML = '<div class="a"><svg><path d="M0 0"></path></svg><div class="b"><div class="c"><div class="d"></div></div></div></div>';
    const lines = treeOf(document.querySelector('.a')!, { depth: 2 });
    expect(lines.some((l) => l.includes('path'))).toBe(false);
    expect(lines.some((l) => l.includes('div.c'))).toBe(true);
    expect(lines.some((l) => l.includes('div.d'))).toBe(false);
  });
  it("names the library's items by Spotify's own pictures and play buttons too, and says what moves Go back (Report 8)", () => {
    document.body.innerHTML = `<nav class="Root__nav-bar"><div class="main-yourLibraryX-collapseButton"><div style="left: -30px; position: relative"><button aria-label="Go back" style="margin-left: -30px; transform: translateX(-30px)"></button></div></div>
      <div class="main-yourLibraryX-libraryRootlist"><ul>
        <li><img src="https://misc.scdn.co/liked-songs/liked-songs-300.jpg"><button aria-label="Play Liked Songs"></button></li>
        <li><img src="https://i.scdn.co/image/ab67secret"></li>
      </ul></div></nav>`;
    const text = wholeReport(createFakeSpotify());
    const items = text.split('\n').find((l) => l.startsWith('library items:'))!;
    expect(items).toContain('misc.scdn.co/liked-songs/liked-songs-300.jpg');
    expect(text).toContain('missing in this Spotify: nothing\nqueue: 0 queued');
    expect(items).toContain('Play Liked Songs');
    // (a cover's own address stays out: its host only, as everywhere)
    expect(items).not.toContain('ab67secret');
    const back = text.split('\n').find((l) => l.startsWith('library Go back:'))!;
    expect(back).toMatch(/button\[label=Go back\].*margin-left -30px.*transform/);
    expect(back).toMatch(/div .*left -30px/);
  });

  it('says how the pins took it, and where the records are drawn', () => {
    const line = (start: string) => wholeReport(createFakeSpotify()).split('\n').find((l) => l.startsWith(start));
    expect(line('last drag, to pin:')).toContain('(the 2D view has not been opened)');
    vi.stubGlobal('nibDrag', { from: 'acc-tile', kept: true, read: 'playlist', places: 'over the view', letGo: 'among the pins' });
    expect(line('last drag, to pin:')).toBe('last drag, to pin: from acc-tile · kept true · read playlist · places over the view · letGo among the pins');
    vi.unstubAllGlobals();
    expect(line('records drawn:')).toContain('none yet');
  });

  it("says what the last drag carried, by its kinds and first words, so Spotify's album drags can be read (report build 8)", () => {
    document.body.innerHTML = '';
    const spotify = createFakeSpotify();
    expect(wholeReport(spotify).split('\n').find((l) => l.startsWith('last drag:'))).toBe('last drag: (none yet)');
    const stop = startWholeReport(spotify);
    const data: Record<string, string> = { 'text/x-spotify-tracks': 'spotify:album:al1', 'text/uri-list': 'https://open.spotify.com/album/al1' };
    const e = Object.assign(new Event('dragstart', { bubbles: true }), { dataTransfer: { types: Object.keys(data), getData: (t: string) => data[t] ?? '' } });
    document.body.dispatchEvent(e);
    const line = wholeReport(spotify).split('\n').find((l) => l.startsWith('last drag:'))!;
    stop();
    expect(line).toContain('text/x-spotify-tracks="spotify:album:al1"');
    expect(line).toContain('text/uri-list="https://open.spotify.com/album/al1"');
  });
});

describe('what is saved on this computer', () => {
  it("says how full it is and what of nibify's takes the most, and nobody's name", async () => {
    const { savedHere } = await import('../src/lib/devreport');
    localStorage.clear();
    localStorage.setItem('ola.nordmann:something', 'x'.repeat(20_000));
    localStorage.setItem('ola.nordmann:accueil:pins', 'x'.repeat(1500));
    localStorage.setItem('nibify:settings', 'x'.repeat(400));
    const said = savedHere();
    expect(said).toMatch(/^22 thousand letters of about 5,000 thousand; nibify's 2 thousand \(accueil:pins 2 thousand, nibify:settings 1 thousand\)$/);
    expect(said).not.toContain('nordmann');
    localStorage.clear();
  });
});

it('leaves out whose Spotify it is: the id in a link, the name on the profile button', () => {
  document.body.insertAdjacentHTML('beforeend', '<button class="nib-top-me" aria-label="Some One"></button>');
  expect(nameless('from spotify:user:abc123:collection, /user/abc123?x, Some One')).toBe('from spotify:user:…:collection, /user/…?x, (profile)');
  document.querySelector('.nib-top-me')!.remove();
});
