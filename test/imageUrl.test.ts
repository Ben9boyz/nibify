// Spotify's pages give their pictures as spotify: addresses; an image or a canvas needs the https form.
import { coverHttps } from '../src/lib/imageUrl';

describe("a picture's https address", () => {
  it('a cover, spotify:image:<id>', () => {
    expect(coverHttps('spotify:image:ab67616d0000b273aa')).toBe('https://i.scdn.co/image/ab67616d0000b273aa');
  });
  it("a playlist's four-cover mosaic, spotify:mosaic:<id>:<id>:<id>:<id>", () => {
    expect(coverHttps('spotify:mosaic:ab67616d0000b273aa:ab67616d0000b273bb:ab67616d0000b273cc:ab67616d0000b273dd')).toBe(
      'https://mosaic.scdn.co/640/ab67616d0000b273aaab67616d0000b273bbab67616d0000b273ccab67616d0000b273dd',
    );
  });
  it('anything else as it is', () => {
    expect(coverHttps('https://image-cdn-ak.spotifycdn.com/image/x')).toBe('https://image-cdn-ak.spotifycdn.com/image/x');
    expect(coverHttps(null)).toBeNull();
  });
});
