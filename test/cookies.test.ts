import { describe, expect, it } from 'vitest'
import { CookieJar } from '../src/main/cookies'

describe('CookieJar', () => {
  it('keeps cookies the server sets and sends them back', () => {
    const jar = new CookieJar()
    jar.absorb(['niben_admin=abc123; path=/; secure; HttpOnly; SameSite=Lax', 'niben_room=ben; expires=Fri, 01 Jan 2100 00:00:00 GMT; path=/'])
    expect(jar.header()).toBe('niben_admin=abc123; niben_room=ben')
  })

  it('replaces a cookie set again (a regenerated session id)', () => {
    const jar = new CookieJar({ niben_admin: 'old' })
    jar.absorb(['niben_admin=new; path=/'])
    expect(jar.header()).toBe('niben_admin=new')
  })

  it('forgets a cookie the server deletes, the way PHP deletes them', () => {
    const jar = new CookieJar({ niben_room: 'ben', niben_admin: 'x' })
    jar.absorb(['niben_room=deleted; expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; path=/'])
    expect(jar.toJSON()).toEqual({ niben_admin: 'x' })
  })

  it('treats an expiry in the past as a delete', () => {
    const jar = new CookieJar({ a: '1' })
    jar.absorb(['a=2; expires=Thu, 01 Jan 2015 00:00:00 GMT'])
    expect(jar.header()).toBe('')
  })

  it('says whether anything changed, so unchanged sessions are not written to disk again', () => {
    const jar = new CookieJar({ a: '1' })
    expect(jar.absorb(['a=1; path=/'])).toBe(false)
    expect(jar.absorb(['a=2; path=/'])).toBe(true)
    expect(jar.absorb([])).toBe(false)
  })

  it('round-trips through JSON', () => {
    const jar = new CookieJar()
    jar.absorb(['a=1', 'b=x=y'])
    expect(new CookieJar(jar.toJSON()).header()).toBe('a=1; b=x=y')
  })
})
