// Spotify gives pictures as spotify: addresses (its own cover, `spotify:image:<id>`; a playlist's four covers,
// `spotify:mosaic:<id>:<id>:<id>:<id>`); an image, a canvas or CSS needs the https form. Anything else stays as it is.

export function coverHttps(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const image = /^spotify:image:([0-9a-f]+)$/i.exec(uri)?.[1];
  if (image) return `https://i.scdn.co/image/${image}`;
  const mosaic = /^spotify:mosaic:([0-9a-f:]+)$/i.exec(uri)?.[1];
  if (mosaic) return `https://mosaic.scdn.co/640/${mosaic.split(':').join('')}`;
  return uri;
}
