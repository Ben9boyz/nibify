// The page report (Option-right-click in a page): on an album's, a playlist's or an artist's page it says what became
// of the page's own picture, so a blur or a photo that's off on the owner's Spotify is fixed from what's really there.
import { pageReport } from '../src/lib/pagereport';
import { createFakeSpotify } from '../src/spotify/fake';

describe('the page report', () => {
  beforeAll(() => (document.elementFromPoint = () => null));
  it("on a playlist's page, says where its picture came from (host only), whether it was read, and if the page got its blur", () => {
    document.body.innerHTML =
      '<div class="Root__main-view" data-nib-own="playlist"><div class="main-view-container"><div class="main-entityHeader-imageContainer"><img data-testid="entity-image" src="https://mosaic.scdn.co/640/secret-path"></div></div></div>';
    const spotify = createFakeSpotify({ start: '/playlist/p' });
    const report = pageReport(spotify);
    expect(report).toContain('own picture:');
    expect(report).toContain('kind playlist · marked playlist');
    expect(report).toContain('header picture mosaic.scdn.co');
    expect(report).toContain('blur no');
    expect(report).not.toContain('secret-path');
  });
  it("reads a header picture given as a spotify: address from its https form", () => {
    document.body.innerHTML =
      '<div class="Root__main-view" data-nib-own="playlist"><div class="main-view-container"><div data-testid="playlist-image"><img src="spotify:image:ab67aa"></div></div></div>';
    expect(pageReport(createFakeSpotify({ start: '/playlist/p' }))).toContain('header picture i.scdn.co');
  });
  it('says nothing of it elsewhere', () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"></div></div>';
    expect(pageReport(createFakeSpotify({ start: '/search' }))).not.toContain('own picture:');
  });
});
