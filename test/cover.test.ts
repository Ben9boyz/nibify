import { describe, expect, it } from 'vitest'
import { coverUrl, fetchCover } from '../src/main/cover'

describe('coverUrl', () => {
  it("takes Spotify's image hosts over https", () => {
    expect(coverUrl('https://i.scdn.co/image/ab67616d0000b273')?.href).toBe('https://i.scdn.co/image/ab67616d0000b273')
    expect(coverUrl('https://mosaic.scdn.co/640/abc')).not.toBeNull()
    expect(coverUrl('https://image-cdn-ak.scdn.co/x')).not.toBeNull()
  })

  it('refuses anything else', () => {
    for (const bad of [
      'http://i.scdn.co/image/x',
      'https://scdn.co.evil.com/x',
      'https://evilscdn.co/x',
      'https://niben.no/x',
      'https://user:pw@i.scdn.co/x',
      'https://i.scdn.co:8443/x',
      'file:///etc/passwd',
      'not a url',
      'https://i.scdn.co/' + 'x'.repeat(2000),
      42,
      null,
    ]) {
      expect(coverUrl(bad), String(bad)).toBeNull()
    }
  })
})

describe('fetchCover', () => {
  const png = new Uint8Array([137, 80, 78, 71])
  const reply = (body: ConstructorParameters<typeof Response>[0], type = 'image/png', status = 200): Response => new Response(body, { status, headers: { 'content-type': type } })

  it("gives the image's bytes and type", async () => {
    const r = await fetchCover(new URL('https://i.scdn.co/image/a'), async () => reply(png))
    expect(r.ok && r.value.type === 'image/png' && [...r.value.bytes]).toEqual([137, 80, 78, 71])
  })

  it('refuses what is not an image, too big, or not there', async () => {
    expect((await fetchCover(new URL('https://i.scdn.co/a'), async () => reply('<html>', 'text/html'))).ok).toBe(false)
    expect((await fetchCover(new URL('https://i.scdn.co/a'), async () => reply(new Uint8Array(3_000_001)))).ok).toBe(false)
    expect((await fetchCover(new URL('https://i.scdn.co/a'), async () => reply(null, 'image/png', 404))).ok).toBe(false)
    expect((await fetchCover(new URL('https://i.scdn.co/a'), async () => { throw new Error('offline') })).ok).toBe(false)
  })

  it('does not follow a redirect off the image host', async () => {
    let asked: RequestInit | undefined
    await fetchCover(new URL('https://i.scdn.co/a'), async (_u, init) => {
      asked = init
      return reply(png)
    })
    expect(asked?.redirect).toBe('error')
  })

  it('in tests, asks another origin for the same path', async () => {
    let asked = ''
    await fetchCover(new URL('https://i.scdn.co/image/a'), async (u) => {
      asked = String(u)
      return reply(png)
    }, 'http://127.0.0.1:5555')
    expect(asked).toBe('http://127.0.0.1:5555/image/a')
  })
})
