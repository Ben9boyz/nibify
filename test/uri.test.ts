import { pageOf } from '../src/lib/uri';

it('turns Spotify URIs into the pages they open', () => {
  expect(pageOf('spotify:artist:0OdUWJ0sBjDrqHygGUXeCF')).toBe('/artist/0OdUWJ0sBjDrqHygGUXeCF');
  expect(pageOf('spotify:album:abc')).toBe('/album/abc');
  expect(pageOf('spotify:user:me:playlist:x')).toBe(null);
  expect(pageOf('')).toBe(null);
});
