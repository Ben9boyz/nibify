// Reads a cover's colours in the window: the image is drawn small onto a canvas and its pixels go to
// paletteFromPixels. Spotify's image host (i.scdn.co) normally allows this (Access-Control-Allow-Origin: *);
// the listening view's own <img> tags of the cover load with crossorigin="anonymous" too, so the cached copy and
// this one are fetched the same way. When the host doesn't allow it, the main process fetches the bytes
// (Spotify's image hosts only, checked there) and the window reads them from a blob URL.
// A cover that can't be read at all gives null and the record keeps its plain colours.
import { paletteFromPixels, type Palette } from './palette'

const SIZE = 24
const cache = new Map<string, Promise<Palette | null>>()

export function coverPalette(url: string): Promise<Palette | null> {
  const known = cache.get(url)
  if (known) return known
  const p = read(url).then(async (pal) => pal ?? (await viaMain(url)))
  cache.set(url, p)
  void p.then((pal) => {
    if (!pal) cache.delete(url) // try again next time
  })
  // a few dozen covers is plenty to keep; the oldest goes first
  if (cache.size > 64) cache.delete(cache.keys().next().value!)
  return p
}

async function viaMain(url: string): Promise<Palette | null> {
  const r = await window.nibify.cover(url).catch(() => null)
  if (!r?.ok) return null
  const blob = URL.createObjectURL(new Blob([r.value.bytes as BlobPart], { type: r.value.type }))
  try {
    return await read(blob, false)
  } finally {
    URL.revokeObjectURL(blob)
  }
}

function read(url: string, cors = true): Promise<Palette | null> {
  return new Promise((done) => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = SIZE
        canvas.height = SIZE
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return done(null)
        ctx.drawImage(img, 0, 0, SIZE, SIZE)
        done(paletteFromPixels(ctx.getImageData(0, 0, SIZE, SIZE).data))
      } catch {
        done(null) // a tainted canvas: the host didn't allow reading it
      }
    }
    img.onerror = () => done(null)
    img.src = url
  })
}
