// The smaller copies of a cover: nibify's own, and the 2D view's (compact's), which must stay alike.
import accueil from '../vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js?raw';
import { render } from '@testing-library/svelte';
import { fireEvent } from '@testing-library/dom';
import { coverSizes } from '../src/lib/imageUrl';
import Cover from '../src/parts/Cover.svelte';

const id = '0123456789abcdef01234567';
const album = `https://i.scdn.co/image/ab67616d0000b273${id}`;
const start = accueil.indexOf('function nibSizes');
const { nibSizes, nibCover } = new Function(`${accueil.slice(start, accueil.indexOf('function Card(', start))}; return { nibSizes, nibCover };`)();

describe('smaller covers', () => {
  it('knows an album’s, an artist’s and a mosaic’s sizes, and leaves others alone; the 2D view the same', () => {
    expect(coverSizes(album)).toBe(`https://i.scdn.co/image/ab67616d00004851${id} 64w, https://i.scdn.co/image/ab67616d00001e02${id} 300w, ${album} 640w`);
    const others = [`https://i.scdn.co/image/ab6761610000e5eb${id}`, `https://mosaic.scdn.co/640/${id}${id}`, `https://i.scdn.co/image/ab67706c0000da84${id}`, 'data:image/png;base64,AA', '', null];
    for (const url of [album, ...others]) expect(nibSizes(url)).toBe(coverSizes(url));
    expect(others.map((u) => !!coverSizes(u))).toEqual([true, true, false, false, false, false]);
    expect(nibCover(`spotify:image:ab67616d0000b273${id}`)).toMatchObject({ src: album, srcSet: coverSizes(album), loading: 'lazy' });
  });

  it('falls back to the whole picture when a small one fails', async () => {
    render(Cover, { src: album, title: 'Blue' });
    const img = document.querySelector('img')!;
    expect(img.getAttribute('srcset')).toBe(coverSizes(album));
    await fireEvent.error(img);
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(img.getAttribute('src')).toBe(album);
  });
});
