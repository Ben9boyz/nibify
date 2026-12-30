// The smaller copies of a cover: nibify's own, and the 2D view's (compact's), which must stay alike.
import accueil from '../vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js?raw';
import { cleanup, render } from '@testing-library/svelte';
import { fireEvent } from '@testing-library/dom';
import { tick } from 'svelte';
import { coverSizes, pictureOf } from '../src/lib/imageUrl';
import Cover from '../src/parts/Cover.svelte';

const id = '0123456789abcdef01234567';
const album = `https://i.scdn.co/image/ab67616d0000b273${id}`;
const start = accueil.indexOf('function nibSizes');
const { nibSizes, nibCover, nibImage } = new Function(`${accueil.slice(start, accueil.indexOf('function Card(', start))}; return { nibSizes, nibCover, nibImage };`)();

describe('smaller covers', () => {
  it('knows an album’s, an artist’s and a mosaic’s sizes, and leaves others alone; the 2D view the same', () => {
    expect(coverSizes(album)).toBe(`https://i.scdn.co/image/ab67616d00004851${id} 64w, https://i.scdn.co/image/ab67616d00001e02${id} 300w, ${album} 640w`);
    const others = [`https://i.scdn.co/image/ab6761610000e5eb${id}`, `https://mosaic.scdn.co/640/${id}${id}`, `https://i.scdn.co/image/ab67706c0000da84${id}`, 'data:image/png;base64,AA', '', null];
    for (const url of [album, ...others]) expect(nibSizes(url)).toBe(coverSizes(url));
    expect(others.map((u) => !!coverSizes(u))).toEqual([true, true, false, false, false, false]);
    expect(nibCover(`spotify:image:ab67616d0000b273${id}`)).toMatchObject({ src: album, srcSet: coverSizes(album), loading: 'lazy' });
  });

  it('a cover you uploaded: by the names Spotify gives its sizes, and as it was where it gives none', () => {
    const at = (size: string) => `spotify:image:ab67706c0000${size}${id}`;
    const listed = [{ url: at('aaaa'), label: 'large' }, { url: at('bbbb'), label: 'standard' }];
    expect(nibImage(listed)).toBe(at('aaaa'));
    expect(nibCover(at('aaaa')).srcSet).toBe(`https://i.scdn.co/image/ab67706c0000bbbb${id} 300w, https://i.scdn.co/image/ab67706c0000aaaa${id} 640w`);
    for (const only of [[{ url: at('cccc') }], [{ url: at('cccc'), label: 'large' }, { url: at('cccc'), label: 'standard' }]]) {
      expect(nibImage(only)).toBe(at('cccc'));
      expect(nibCover(at('cccc'))).toMatchObject({ src: at('cccc') });
      expect(nibCover(at('cccc')).srcSet).toBeUndefined();
    }
    expect(nibImage(undefined)).toBeNull();
  });

  it('falls back to the whole picture when a small one fails', async () => {
    render(Cover, { src: album, title: 'Blue' });
    const img = document.querySelector('img')!;
    expect(img.getAttribute('srcset')).toBe(coverSizes(album));
    await fireEvent.error(img);
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(img.getAttribute('src')).toBe(album);
  });

  it('…also where the 2D view has it by Spotify’s own address: your own playlists', () => {
    const mine = `ab67706c0000da84${id}`;
    document.body.innerHTML = `<img src="spotify:image:${mine}">`;
    Object.defineProperties(document.images[0]!, { complete: { value: true }, naturalWidth: { value: 300 }, currentSrc: { value: `spotify:image:${mine}` } });
    const { container } = render(Cover, { src: `spotify:image:${mine}`, title: 'Mine', cors: true, fades: true });
    expect([...container.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual([`https://i.scdn.co/image/${mine}`, `spotify:image:${mine}`]);
  });

  it('a sleeve has the cover the page has already, until its own has come', async () => {
    const small = album.replace('b273', '1e02');
    document.body.innerHTML = `<img id="grid" src="${small}"><img id="other" src="${small.replace('0123', '3210')}">`;
    for (const img of document.images) {
      Object.defineProperties(img, { complete: { value: true }, naturalWidth: { value: 300 }, currentSrc: { value: img.src } });
    }
    Image.prototype.decode = () => Promise.resolve();
    try {
      const { container } = render(Cover, { src: album, title: 'Blue', cors: true, fades: true });
      const [own, stand] = [...container.querySelectorAll('img')];
      expect([own!.src, stand!.src, stand!.hasAttribute('crossorigin')]).toEqual([album, small, false]);
      await fireEvent.load(own!);
      await new Promise((r) => setTimeout(r));
      expect(container.querySelectorAll('img').length).toBe(1);
      // (none there: nothing stands in)
      document.getElementById('grid')!.remove();
      expect(render(Cover, { src: album, title: 'Blue', cors: true, fades: true }).container.querySelectorAll('.stand').length).toBe(0);
    } finally {
      cleanup();
      document.body.innerHTML = '';
      delete (Image.prototype as { decode?: unknown }).decode;
    }
  });

  it('one cover is one picture, whatever its size', () => {
    expect(pictureOf(`https://i.scdn.co/image/ab67706c0000da84${id}`)).toBe(pictureOf(`https://image-cdn-ak.spotifycdn.com/image/ab67706c0000d72c${id}`));
    expect(pictureOf(album.replace('b273', '1e02'))).toBe(pictureOf(album));
    expect(pictureOf(`https://mosaic.scdn.co/300/${id}`)).toBe(pictureOf(`https://mosaic.scdn.co/640/${id}`));
    expect(pictureOf(album.replace('0123', '3210'))).not.toBe(pictureOf(album));
    expect(pictureOf('data:image/png;base64,AA')).toBe('data:image/png;base64,AA');
  });

  it('a new cover comes as its small copy first, then whole; the one before stays until then', async () => {
    vi.useFakeTimers();
    const ready: Record<string, () => void> = {};
    Image.prototype.decode = function (this: HTMLImageElement) {
      return new Promise<void>((done) => (ready[this.src] = done));
    };
    try {
      const next = album.replace('0123', '3210');
      const mid = next.replace('b273', '1e02');
      const { rerender } = render(Cover, { src: album, title: 'Blue', cors: true });
      const src = () => document.querySelector('img')!.getAttribute('src');
      await rerender({ src: next });
      // (a slow line, or computer: never an empty sleeve)
      await vi.advanceTimersByTimeAsync(1500);
      expect(src()).toBe(album);
      ready[mid]!();
      await vi.advanceTimersByTimeAsync(1);
      expect(src()).toBe(mid);
      await vi.advanceTimersByTimeAsync(5000);
      expect(src()).toBe(mid);
      ready[next]!();
      await vi.advanceTimersByTimeAsync(1);
      expect(src()).toBe(next);
    } finally {
      vi.useRealTimers();
      delete (Image.prototype as { decode?: unknown }).decode;
    }
  });

  it('a sleeve’s cover stays until the one after it is ready to be drawn', async () => {
    let ready = () => {};
    Image.prototype.decode = () => new Promise<void>((done) => (ready = done));
    try {
      const small = album.replace('b273', '1e02');
      const { rerender } = render(Cover, { src: small, title: 'Blue', cors: true });
      const src = () => document.querySelector('img')!.getAttribute('src');
      await rerender({ src: album });
      expect(src()).toBe(small);
      ready();
      await new Promise((r) => setTimeout(r));
      await tick();
      expect(src()).toBe(album);
      await rerender({ src: null });
      expect(document.querySelector('img')).toBeNull();
    } finally {
      delete (Image.prototype as { decode?: unknown }).decode;
    }
  });
});

it('no picture in the 2D view is loaded whole for a small place: they all go through nibCover', () => {
  const own = [...accueil.matchAll(/h\("img", \{([^}]*)/g)].map((m) => m[1]!.trim());
  expect(own.length).toBeGreaterThan(7);
  expect(own.filter((p) => !p.startsWith('...nibCover('))).toEqual([]);
});

it('a card whose play count is the same is the same card, so only those that changed are drawn again', () => {
  const from = accueil.indexOf('const nibCounted');
  const { withPlays } = new Function('playsLabel', `${accueil.slice(from, accueil.indexOf("// nibify: what's found", from))}; return { withPlays };`)((n: number) => (n ? ` · ${n}` : ''));
  const items = [{ uri: 'a', baseSub: 'You' }, { uri: 'b', baseSub: 'You' }];
  const first = withPlays(items, { a: { n: 1 } });
  expect(first).toEqual([{ uri: 'a', baseSub: 'You', n: 1, sub: 'You · 1' }, { uri: 'b', baseSub: 'You', n: 0, sub: 'You' }]);
  const next = withPlays(items, { a: { n: 2 } });
  expect(next[0]).toMatchObject({ n: 2, sub: 'You · 2' });
  expect(next[0]).not.toBe(first[0]);
  expect(next[1]).toBe(first[1]);
});
