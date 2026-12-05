// Cover images for the window, when the window can't read them itself (the image host sent no CORS header,
// so a canvas can't take its colours). Only Spotify's image hosts, only https, only images, only small ones.
import type { Result } from '@shared/types'

const MAX_BYTES = 3_000_000

/** The cover's URL if it is one of Spotify's image hosts (i.scdn.co, mosaic.scdn.co, …) over https; else null. */
export function coverUrl(v: unknown): URL | null {
  if (typeof v !== 'string' || v.length > 1000) return null
  let u: URL
  try {
    u = new URL(v)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null
  if (u.hostname !== 'scdn.co' && !u.hostname.endsWith('.scdn.co')) return null
  return u
}

const fail = (error: string, code: 'bad_reply' | 'offline' | `http_${number}`): Result<never> => ({ ok: false, error, code })

/**
 * Fetches a cover's bytes. `origin` (tests only) asks another server for the same path.
 */
export async function fetchCover(
  url: URL,
  fetcher: (input: string, init?: RequestInit) => Promise<Response>,
  origin?: string,
): Promise<Result<{ type: string; bytes: Uint8Array }>> {
  const target = origin ? origin.replace(/\/+$/, '') + url.pathname + url.search : url.href
  let res: Response
  try {
    res = await fetcher(target, { redirect: 'error', signal: AbortSignal.timeout(10_000) })
  } catch {
    return fail("The cover couldn't be fetched.", 'offline')
  }
  if (!res.ok) return fail("The cover couldn't be fetched.", `http_${res.status}`)
  const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase()
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return fail("That isn't a cover.", 'bad_reply')
  const bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes.length > MAX_BYTES) return fail('The cover is too big.', 'bad_reply')
  return { ok: true, value: { type, bytes } }
}
