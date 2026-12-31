// How light a picture is, for white words to lie on it (parts/FullCanvas: a Canvas behind the lyrics is turned down by it).
// Apart from the mirror, whose own canvas is never read back: this is another, tiny, and kept in memory.

/** so many squares across and down */
const SQUARES = 8;
let small: CanvasRenderingContext2D | null = null;

/** 0 to 1: the lighter parts of it (a quarter is lighter still), where words over it are lost first */
export function lightOf(rgba: ArrayLike<number>): number {
  const all: number[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) all.push((0.2126 * rgba[i]! + 0.7152 * rgba[i + 1]! + 0.0722 * rgba[i + 2]!) / 255);
  return all.sort((a, b) => a - b)[Math.floor(all.length * 0.75)] ?? 1;
}

/** a picture that may not be read counts as white */
export function lightIn(picture: HTMLCanvasElement): number {
  try {
    small ??= Object.assign(document.createElement('canvas'), { width: SQUARES, height: SQUARES }).getContext('2d', { willReadFrequently: true });
    small!.drawImage(picture, 0, 0, SQUARES, SQUARES);
    return lightOf(small!.getImageData(0, 0, SQUARES, SQUARES).data);
  } catch {
    small = null;
    return 1;
  }
}
