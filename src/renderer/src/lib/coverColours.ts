// Reads a cover's colours in the window: the image is drawn small onto a canvas and its pixels go to
// paletteFromPixels. Spotify's image host (i.scdn.co) allows this (it sends Access-Control-Allow-Origin: *).
// A cover that can't be read (no CORS, gone, offline) gives null and the record keeps its plain colours.
import { paletteFromPixels, type Palette } from './palette'

const SIZE = 24
const cache = new Map<string, Promise<Palette | null>>()

export function coverPalette(url: string): Promise<Palette | null> {
  const known = cache.get(url)
  if (known) return known
  const p = read(url)
  cache.set(url, p)
  // a few dozen covers is plenty to keep; the oldest goes first
  if (cache.size > 64) cache.delete(cache.keys().next().value!)
  return p
}

function read(url: string): Promise<Palette | null> {
  return new Promise((done) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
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
    img.onerror = () => {
      cache.delete(url) // try again next time
      done(null)
    }
    img.src = url
  })
}
