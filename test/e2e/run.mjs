// End-to-end: the built app against a fake niben server, with Spotify's player script swapped for a fake.
// Walks the ticket's path: log in → saved albums listed → click one → the server is asked to play it on
// the app's own device. Then a restart: still logged in.
//   npm run test:e2e        (on Linux without a display: xvfb-run -a npm run test:e2e)
import { createServer } from 'node:http'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { _electron as electron } from 'playwright'
import { FakeNiben, sampleAlbums } from '../fakeNiben.ts'

const DEVICE = 'e2edevice0000000000000001'
const COVER = 'https://i.scdn.co/image/e2e-red-cover'
// a cover the image host lets the window read (CORS), and one it doesn't: the main process fetches that one
const NOCORS_COVER = 'https://i.scdn.co/image/e2e-nocors-cover'
// an 8×8 cover: mostly one colour, a cream band across it
const png = (rgb) => {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(td))
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(8, 0)
  ihdr.writeUInt32BE(8, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const rows = []
  for (let y = 0; y < 8; y++) rows.push(0, ...Array.from({ length: 8 }, () => (y === 5 ? [236, 226, 206] : rgb)).flat())
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.from(rows))), chunk('IEND', Buffer.alloc(0))])
}
const COVER_PNG = png([178, 52, 40]) // brick red
const NOCORS_PNG = png([40, 70, 170]) // blue
let coverFetches = 0
const FAKE_SDK = `
  window.Spotify = { Player: class {
    constructor(o) { this.o = o; this.l = {}; this.calls = []; window.__fakePlayer = this }
    addListener(e, f) { this.l[e] = f; return true }
    async connect() { this.o.getOAuthToken(() => {}); setTimeout(() => this.l.ready?.({ device_id: '${DEVICE}' }), 50); return true }
    disconnect() {} async activateElement() {}
    async togglePlay() { this.calls.push('toggle') } async nextTrack() { this.calls.push('next') } async previousTrack() { this.calls.push('prev') }
    async seek(ms) { this.calls.push('seek:' + ms) } async setVolume(v) { this.calls.push('volume:' + v) }
  } };
  window.onSpotifyWebPlaybackSDKReady();`

const fake = new FakeNiben({ albums: sampleAlbums })
const server = createServer(async (req, res) => {
  const chunks = []
  // (the main process asks here for covers, in place of Spotify's image host: NIBIFY_COVER_ORIGIN)
  if (req.url === '/image/e2e-nocors-cover') {
    coverFetches++
    return res.writeHead(200, { 'content-type': 'image/png' }).end(NOCORS_PNG)
  }
  for await (const c of req) chunks.push(c)
  const body = chunks.length ? Buffer.concat(chunks) : undefined
  const r = await fake.handle(`http://127.0.0.1${req.url}`, { method: req.method, headers: req.headers, body })
  const headers = {}
  r.headers.forEach((v, k) => { if (k !== 'set-cookie') headers[k] = v })
  const cookies = r.headers.getSetCookie()
  if (cookies.length) headers['set-cookie'] = cookies
  res.writeHead(r.status, headers).end(Buffer.from(await r.arrayBuffer()))
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const NIBEN_URL = `http://127.0.0.1:${server.address().port}`
const profile = mkdtempSync(join(tmpdir(), 'nibify-e2e-'))
const shots = new URL('./shots/', import.meta.url).pathname
mkdirSync(shots, { recursive: true })

const env = { ...process.env, NIBEN_URL, NIBIFY_USER_DATA: profile, NIBIFY_COVER_ORIGIN: NIBEN_URL }
delete env.NODE_OPTIONS
delete env.ELECTRON_RENDERER_URL

async function launch() {
  const app = await electron.launch({ args: ['--no-sandbox', '.'], env })
  const win = await app.firstWindow()
  await win.route('https://sdk.scdn.co/**', (route) => route.fulfill({ contentType: 'text/javascript', body: FAKE_SDK }))
  // a cover on Spotify's image host, which allows reading its pixels (as i.scdn.co does)
  await win.route(COVER, (route) => route.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: COVER_PNG }))
  // (CORS for some other site only: the window can't read its pixels. Playwright adds an allow-all header
  // when there is none, so this one names another origin.)
  await win.route(NOCORS_COVER, (route) => route.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': 'https://elsewhere.example' }, body: NOCORS_PNG }))
  // (the browser's own note that the no-CORS cover was refused is expected; nothing else is)
  win.on('console', (m) => { if (m.type() === 'error' && !(m.text() + m.location().url).includes('e2e-nocors-cover')) errors.push(m.text()) })
  win.on('pageerror', (e) => errors.push(String(e)))
  win.on('request', (r) => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) fetchedFonts.push(r.url()) })
  await win.setViewportSize({ width: 1000, height: 700 }).catch(() => {})
  return { app, win }
}

// Spotify reports a song of Blue playing (n = 1–6), as the real player does. `paused` with position 0 after the
// last song is how Spotify says the record ran out; `context: null` is a song played on its own. `image`: the cover.
async function emit(win, n, position, duration = 184000, { paused = false, context = sampleAlbums[0].uri, image = null } = {}) {
  const track = (k) => ({ uri: `spotify:track:1111111111aaaaaa000${k}`, name: `Song ${k}`, album: { name: 'Blue', uri: sampleAlbums[0].uri, images: image ? [{ url: image }] : [] }, artists: [{ name: 'Joni Mitchell' }] })
  await win.evaluate((s) => window.__fakePlayer.l.player_state_changed(s), {
    paused, position, duration, shuffle: false, repeat_mode: 0, context: { uri: context },
    track_window: { current_track: track(n), next_tracks: n < 6 && context ? [track(n + 1)] : [] },
  })
}

const errors = []
const fetchedFonts = []
const check = (ok, what) => { if (!ok) throw new Error(`✗ ${what}`); console.log(`✓ ${what}`) }
let failed = false
try {
  let { app, win } = await launch()
  await win.getByRole('button', { name: 'Log in' }).waitFor()
  await win.waitForTimeout(1200) // (let the record finish rising)
  await win.screenshot({ path: join(shots, '1-login.png') })

  await win.getByLabel('Username').fill('kari')
  await win.getByLabel('Password').fill('wrong')
  await win.getByRole('button', { name: 'Log in' }).click()
  await win.getByRole('alert').waitFor()
  check((await win.getByRole('alert').textContent()).includes('Feil brukernavn'), "a wrong password shows the server's message")

  await win.getByLabel('Password').fill('kari-pw')
  await win.getByRole('button', { name: 'Log in' }).click()

  // ── Records: one crate, A–Z ──
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  const sleeves = await win.locator('.crate .pull').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  check(sleeves.join('|') === 'Abbey Road by The Beatles, 1969|Blue by Joni Mitchell, 1971|Kind of Blue by Miles Davis, 1959', `Records is one crate, A–Z by artist (${sleeves.length} sleeves)`)
  const dividers = await win.locator('.crate .divider').allTextContents()
  check(dividers.join('') === 'BJM', `paper dividers mark the letters (${dividers.join(' ')})`)
  await win.getByText('Ready. Pick a record.').waitFor()

  await win.locator('.sleeve').nth(1).hover()
  await win.getByRole('button', { name: 'Play Blue' }).click()
  await win.waitForFunction(() => true)
  await win.waitForTimeout(200)
  check(fake.plays.at(-1)?.uri === sampleAlbums[0].uri && fake.plays.at(-1)?.device === DEVICE && !fake.plays.at(-1)?.track, 'the play button on a sleeve plays that record on the app device')
  await win.waitForTimeout(400)
  await win.screenshot({ path: join(shots, '2-records.png') })

  // ── an album: Side A / Side B, double-click plays from that song ──
  await win.getByRole('button', { name: 'Blue by Joni Mitchell, 1971' }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()
  await win.getByRole('region', { name: 'Side B' }).waitFor()
  const sideA = await win.getByRole('region', { name: 'Side A' }).locator('.name').allTextContents()
  const sideB = await win.getByRole('region', { name: 'Side B' }).locator('.name').allTextContents()
  check(sideA.join(',') === 'Song 1,Song 2,Song 3' && sideB.join(',') === 'Song 4,Song 5,Song 6', `the album opens as Side A (${sideA.length}) and Side B (${sideB.length})`)
  await win.getByRole('option', { name: /Song 4/ }).dblclick()
  await win.waitForTimeout(200)
  const p = fake.plays.at(-1)
  check(p?.uri === sampleAlbums[0].uri && p?.track === 'spotify:track:1111111111aaaaaa0004', 'double-clicking a song plays the album from that song')

  // ── Spotify reports it playing: the corner card follows, and the record turns in place ──
  await win.evaluate((uri) => window.__fakePlayer.l.player_state_changed({
    paused: false, position: 30000, duration: 184000, shuffle: false, repeat_mode: 0, context: { uri },
    track_window: {
      current_track: { uri: 'spotify:track:1111111111aaaaaa0004', name: 'Song 4', album: { name: 'Blue', uri, images: [] }, artists: [{ name: 'Joni Mitchell' }] },
      next_tracks: [{ uri: 'spotify:track:1111111111aaaaaa0005', name: 'Song 5', album: { name: 'Blue', uri, images: [] }, artists: [{ name: 'Joni Mitchell' }] }],
    },
  }), sampleAlbums[0].uri)
  await win.locator('.peek .disc.spin').waitFor()
  check((await win.locator('.peek .name').textContent()) === 'Song 4', 'the corner card shows the playing song')
  await win.getByRole('option', { name: /Song 2/ }).focus()
  await win.keyboard.press('Enter')
  await win.waitForTimeout(200)
  check(fake.plays.at(-1)?.track === 'spotify:track:1111111111aaaaaa0002', 'Enter on a focused song plays from it too')
  check(await win.locator('.song.now').filter({ hasText: 'Song 4' }).count() === 1, 'the playing song is marked on the album')

  // ── the draft's base look (#20): its type, bundled; its buttons; the playing mark; reduced motion ──
  const look = await win.evaluate(async () => {
    await document.fonts.ready
    const css = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop]
    return {
      fonts: ['600 16px Manrope', '500 40px Fraunces', 'italic 400 20px Fraunces'].map((f) => document.fonts.check(f)),
      loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
      body: css('body', 'fontFamily'),
      title: css('h1', 'fontFamily'),
      play: css('.actions .btn.pri', 'backgroundColor'),
      eq: document.querySelectorAll('.song.now .eq i').length,
      big: css('.peek .cb.big', 'borderRadius'),
    }
  })
  check(look.fonts.every(Boolean) && look.loaded.includes('Manrope') && look.loaded.includes('Fraunces'), `Manrope and Fraunces come with the app (${[...new Set(look.loaded)].join(', ')})`)
  check(look.body.startsWith('Manrope') && look.title.startsWith('Fraunces'), `the interface is set in Manrope, titles in Fraunces (${look.body.split(',')[0]} / ${look.title.split(',')[0]})`)
  check(look.play === 'rgb(239, 230, 214)' && look.big === '50%', "Play is the draft's cream button, play/pause a round one")
  check(look.eq === 3, 'the playing song carries the three-bar playing mark')
  await win.emulateMedia({ reducedMotion: 'reduce' })
  const still = await win.locator('.song.now .eq i').first().evaluate((el) => [getComputedStyle(el).animationDuration, getComputedStyle(el).animationIterationCount])
  check(still[0] === '0.001s' && still[1] === '1', `reduced motion turns the animations off (${still.join(' × ')})`)
  await win.emulateMedia({ reducedMotion: 'no-preference' })
  await win.waitForTimeout(800)
  const centres = []
  for (let i = 0; i < 6; i++) {
    centres.push(await win.locator('.jacket .disc').evaluate((el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }))
    await win.waitForTimeout(170)
  }
  const drift = Math.max(...centres.map(([x, y]) => Math.hypot(x - centres[0][0], y - centres[0][1])))
  check(drift < 0.5, `the playing record spins in place (centre drifted ${drift.toFixed(2)}px)`)
  await win.getByRole('button', { name: 'Pause' }).last().click()
  await win.getByRole('button', { name: 'Next' }).click()
  await win.getByRole('button', { name: 'Previous' }).click()
  await win.waitForTimeout(200)
  const calls = await win.evaluate(() => window.__fakePlayer.calls)
  const skips = fake.controls.map((c) => c.op).join(',')
  check(calls.join(',') === 'toggle' && skips === 'next,previous', `play/pause goes to the player; next and previous go through niben (${calls.join(',')} / ${skips})`)
  fake.controls.length = 0
  await win.screenshot({ path: join(shots, '3-album.png') })

  // ── listening: the corner card's record opens the turntable, full window ──
  await win.evaluate(() => { window.__fakePlayer.calls.length = 0 })
  await win.getByRole('button', { name: 'Open the turntable' }).click()
  await win.getByRole('heading', { name: 'Song 4', level: 1 }).waitFor()
  check(!(await win.locator('aside.side').count()) && !(await win.locator('.peek').count()), 'the corner card opens the listening view: full window, no sidebar, no corner card')
  const where = await win.locator('.np .meta').textContent()
  check(/Side B · song 1 of 3 · \d+:\d\d left on the record/.test(where), `it places the song on its side (${where.trim()})`)
  check(await win.getByRole('group', { name: 'Side B' }).getByRole('button').count() === 3, 'the side bar has one segment per song on the side')
  check((await win.locator('.upnext .k').textContent()) === 'Up next' && (await win.locator('.upnext b').textContent()) === 'Song 5', '"Up next" shows the record’s next song')
  const arm = await win.locator('.vy .arm').evaluate((el) => parseFloat(el.dataset.angle))
  check(arm >= 12 && arm <= 30, `the tonearm is down on the record while it plays (${arm.toFixed(1)}°)`)
  // the draft's turntable (#23): a see-through record in the cover's colours, grooves, sheen, label ring, brass arm
  const vy = await win.locator('.vy').evaluate((el) => ({
    press: el.dataset.press, label: el.dataset.label, arm: el.dataset.arm, on: el.classList.contains('on'),
    parts: ['.plat', '.shd', '.rec', '.spin', '.art', '.tint', '.grv', '.lbl', '.sheen', '.rim', '.pin', '.tarm'].every((q) => el.querySelector(q)),
    ring: el.querySelector('.lbl textPath')?.textContent,
    spin: getComputedStyle(el.querySelector('.spin')).animationPlayState,
  }))
  check(vy.press === 'glass' && vy.label === 'ring' && vy.arm === 'brass' && vy.parts && vy.on && vy.spin === 'running', `the record is stained glass with a label ring and a brass arm, turning (${JSON.stringify(vy)})`)
  check(vy.ring === 'JONI MITCHELL ★ BLUE ★', `the label carries the artist and the record round it (${vy.ring})`)
  // the deck leans after the mouse
  const deckBox = await win.locator('.deck').boundingBox()
  await win.mouse.move(deckBox.x + deckBox.width, deckBox.y)
  await win.waitForTimeout(300)
  const leaning = await win.locator('.rig').evaluate((el) => el.style.transform)
  const sheenAt = await win.locator('.deck').evaluate((el) => el.style.getPropertyValue('--sh'))
  check(leaning === 'rotateX(17deg) rotateY(4deg)' && sheenAt === '15deg', `the deck tilts after the mouse, 10° at most, and the sheen moves (${leaning}, ${sheenAt})`)
  await win.mouse.move(deckBox.x + deckBox.width * 0.6, deckBox.y + deckBox.height * 0.55)
  await win.waitForTimeout(1500) // (let the arm settle)
  await win.screenshot({ path: join(shots, '6-listening.png') })
  // reduced motion: the record stands still and the deck doesn't lean
  await win.emulateMedia({ reducedMotion: 'reduce' })
  await win.mouse.move(deckBox.x + 10, deckBox.y + 10)
  await win.waitForTimeout(300)
  const calm = await win.evaluate(() => [getComputedStyle(document.querySelector('.vy .spin')).animationName, document.querySelector('.rig').style.transform])
  check(calm[0] === 'none' && calm[1] === 'none', `with reduced motion the record doesn't spin and the deck doesn't tilt (${calm.join(', ')})`)
  await win.emulateMedia({ reducedMotion: 'no-preference' })

  // the record takes its colours from the playing cover
  await emit(win, 4, 30000, 184000, { image: COVER })
  await win.waitForFunction(() => document.querySelector('.vy')?.style.getPropertyValue('--v1') !== '#3a332e')
  const v = await win.locator('.vy').evaluate((el) => ['--v0', '--v1', '--v2'].map((k) => el.style.getPropertyValue(k)))
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(v[1].slice(i, i + 2), 16))
  check(r > g + 40 && r > b + 40, `the record is pressed in the cover's colours (${v.join(' ')})`)
  await win.mouse.move(deckBox.x + deckBox.width * 0.6, deckBox.y + deckBox.height * 0.55)
  await win.waitForTimeout(800)
  await win.screenshot({ path: join(shots, '6b-listening-coloured.png') })
  // a cover whose host sends no CORS header: the main process fetches it and the colours still come through
  const red = v[1]
  await emit(win, 4, 30000, 184000, { image: NOCORS_COVER })
  await win.waitForFunction((was) => document.querySelector('.vy')?.style.getPropertyValue('--v1') !== was, red, { timeout: 5000 })
  const vb = await win.locator('.vy').evaluate((el) => el.style.getPropertyValue('--v1'))
  const [rb, gb, bb] = [1, 3, 5].map((i) => parseInt(vb.slice(i, i + 2), 16))
  check(bb > rb + 40 && bb > gb && coverFetches === 1, `a cover the window can't read is fetched by the main process, and its colours still come through (${vb}, ${coverFetches} fetch)`)
  const sleeveShows = await win.locator('.slv img').evaluate((el) => el.complete && el.naturalWidth > 0)
  check(sleeveShows, 'that cover still shows on the sleeve')
  check((await win.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--amb').trim())) === vb, `the room's glow takes the record's colour (${vb})`)

  // nothing on the turntable: the draft's empty platter
  await win.evaluate(() => window.__fakePlayer.l.player_state_changed({ paused: true, position: 0, duration: 0, shuffle: false, repeat_mode: 0, context: { uri: null }, track_window: { current_track: null, next_tracks: [] } }))
  await win.getByRole('heading', { name: 'The platter is empty.', level: 1 }).waitFor()
  check((await win.getByText('Pull a record from a crate.').count()) === 1 && (await win.getByRole('button', { name: 'Go to your library' }).count()) === 1 && (await win.locator('.vy').getAttribute('data-press')) === 'black', 'with nothing playing, the platter is empty: a black record and a way to your library')
  await win.waitForTimeout(1500)
  await win.screenshot({ path: join(shots, '6c-listening-empty.png') })
  await emit(win, 4, 30000)
  await win.getByRole('heading', { name: 'Song 4', level: 1 }).waitFor()

  await win.getByRole('button', { name: 'Play Song 6' }).click()
  await win.waitForTimeout(200)
  check(fake.plays.at(-1)?.track === 'spotify:track:1111111111aaaaaa0006', 'clicking a segment of the side bar plays that song')
  await win.getByRole('button', { name: 'Shuffle' }).click()
  await win.getByRole('button', { name: /^Repeat/ }).click()
  await win.getByRole('button', { name: /^Repeat/ }).click()
  await win.waitForTimeout(200)
  check(JSON.stringify(fake.controls.slice(0, 3)) === JSON.stringify([{ action: 'spotify_control', op: 'shuffle', state: true }, { action: 'spotify_repeat', state: 'context' }, { action: 'spotify_repeat', state: 'track' }]), 'shuffle and repeat (off → record → song) reach niben')
  check((await win.getByRole('button', { name: 'Shuffle' }).getAttribute('aria-pressed')) === 'true' && (await win.getByRole('button', { name: 'Repeat: this song' }).count()) === 1, 'the buttons show shuffle on and repeat-one')
  await win.getByLabel('Position in the song').evaluate((el) => { el.value = '60000'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) })
  await win.getByLabel('Volume').evaluate((el) => { el.value = '30'; el.dispatchEvent(new Event('input', { bubbles: true })) })
  await win.waitForTimeout(200)
  const lcalls = await win.evaluate(() => window.__fakePlayer.calls)
  check(fake.controls.at(-1)?.op === 'seek' && fake.controls.at(-1)?.ms === 60000 && lcalls.includes('volume:0.3'), `seeking goes through niben, the volume to the in-app player (${lcalls.join(',')})`)
  check((await win.getByLabel('Position in the song').getAttribute('aria-valuetext')) === '1:00 of 3:04', 'the seek bar reads as a time, not milliseconds')
  // let go of the seek bar with no change event (Chromium sends none when you let go where you started): it still seeks, and doesn't freeze
  await win.getByLabel('Position in the song').evaluate((el) => { el.value = '90000'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })) })
  await win.waitForTimeout(200)
  check(fake.controls.at(-1)?.op === 'seek' && fake.controls.at(-1)?.ms === 90000, 'letting go of the seek bar seeks, even with no change event')
  await emit(win, 4, 120000)
  await win.waitForTimeout(100)
  check((await win.getByLabel('Position in the song').getAttribute('aria-valuetext')) === '2:00 of 3:04', 'after letting go the seek bar follows the song again')

  // a listening lock set on niben holds here too
  fake.lockedUntil = Date.now() / 1000 + 600
  await win.getByRole('button', { name: 'Next', exact: true }).click()
  await win.getByText('This record is locked: listen to the end first.').waitFor()
  check(true, 'a locked record refuses skipping, and says so')
  fake.lockedUntil = 0

  // ── when the record ends (#27): the last song says what follows; Free listening only says it ended ──
  await emit(win, 6, 120000)
  await win.locator('.upnext').getByText('Quiet.').waitFor()
  check((await win.locator('.upnext .k').textContent()) === 'After this' && (await win.locator('.upnext small').textContent()) === 'Nothing is queued, so the room goes silent when this ends.', 'on the last song with nothing queued: "After this · Quiet."')
  await win.waitForTimeout(1500)
  await win.screenshot({ path: join(shots, '12-after-this.png') })
  const playsBeforeEnd = fake.plays.length
  await emit(win, 6, 183000)
  await win.waitForTimeout(1200)
  await emit(win, 6, 0, 184000, { paused: true })
  await win.getByText('That was the whole record. Nothing plays next unless you choose it.').waitFor()
  check((await win.getByRole('heading', { name: 'Song 6', level: 1 }).count()) === 1 && fake.plays.length === playsBeforeEnd, 'Free listening: a record played to its end says so in a note, stays on the turntable, and nothing else starts')
  await emit(win, 3, 183000, 184000, { context: null })
  await win.waitForTimeout(1200)
  await emit(win, 3, 0, 184000, { paused: true, context: null })
  await win.getByText('That was it. Nothing else is queued.').waitFor()
  check(true, 'a song played on its own ends with "That was it. Nothing else is queued."')
  await emit(win, 4, 30000)
  await win.locator('.upnext').getByText('Song 5').waitFor()
  check(true, 'the bottom line follows the song, live')

  await win.setViewportSize({ width: 420, height: 800 })
  await win.waitForTimeout(1500)
  await win.screenshot({ path: join(shots, '7-listening-narrow.png') })
  await win.setViewportSize({ width: 1000, height: 700 })
  await win.getByRole('button', { name: 'Back to browsing' }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()
  check(true, '"Back to browsing" returns to where you were')

  // ── the queue: nibify's own, handed to Spotify a song at a time ──
  await win.getByRole('button', { name: 'Add to queue' }).click()
  await win.getByText('Added 6 songs to the queue').waitFor()
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  const drawer = win.getByRole('complementary', { name: 'Queue' })
  await drawer.getByRole('heading', { name: 'Next in queue' }).waitFor()
  await win.waitForTimeout(400)
  const queued = () => drawer.getByRole('list', { name: 'Next in queue' }).locator('.name').allTextContents()
  check((await queued()).join(',') === 'Song 1,Song 2,Song 3,Song 4,Song 5,Song 6', 'the corner card opens the queue drawer, with the album queued')
  const from = await drawer.getByRole('heading', { name: /^Next from/ }).textContent()
  check(from === 'Next from: Blue' && (await drawer.locator('.later .name').allTextContents()).join(',') === 'Song 5,Song 6', `"Next from" shows the rest of the album (${from})`)
  const rows = drawer.locator('.queued .row')
  await rows.nth(2).locator('.grip').dragTo(rows.nth(0))
  check((await queued()).slice(0, 3).join(',') === 'Song 3,Song 1,Song 2', `dragging reorders the queue (${(await queued()).slice(0, 3).join(',')})`)
  await rows.nth(2).hover()
  // a click on × with the mouse moving a little is still a click (only the grip starts a drag)
  const x = await drawer.getByRole('button', { name: 'Remove Song 2 from the queue' }).boundingBox()
  await win.mouse.move(x.x + 8, x.y + 8)
  await win.mouse.down()
  await win.mouse.move(x.x + 11, x.y + 10)
  await win.mouse.up()
  await rows.nth(0).locator('.song').focus()
  await win.keyboard.press('Alt+ArrowDown')
  check((await queued()).join(',') === 'Song 1,Song 3,Song 4,Song 5,Song 6', `× removes a song, Alt+↓ moves one (${(await queued()).join(',')})`)
  await win.waitForTimeout(700)
  check(fake.myQueue.map((t) => t.name).join(',') === 'Song 1,Song 3,Song 4,Song 5,Song 6', 'the queue is saved on niben (the same on every device)')
  check((await drawer.locator('[aria-live]').textContent()).includes('moved to place 2'), 'moves are read out to screen readers')
  await win.screenshot({ path: join(shots, '8-queue.png') })

  await emit(win, 4, 178000) // 6 s left of Song 4
  await win.waitForFunction(() => document.querySelector('.queued .row.fixed'))
  check(fake.enqueued.at(-1) === 'spotify:track:1111111111aaaaaa0001', 'near the end of a song, the first queued song is handed to Spotify')
  check((await drawer.locator('.fixed .by').textContent()) === 'Starting next' && !(await drawer.getByRole('button', { name: 'Remove Song 1 from the queue' }).count()), 'the song on its way is shown as starting next, and is fixed')
  await emit(win, 1, 0)
  await win.waitForTimeout(300)
  check((await queued()).join(',') === 'Song 3,Song 4,Song 5,Song 6', 'when Spotify starts it, it leaves the queue')
  check((await drawer.locator('.past .name').allTextContents()).includes('Song 4'), 'the song before goes on Recently played')
  await drawer.getByRole('button', { name: 'Clear' }).click()
  check((await queued()).length === 0, 'Clear empties the queue')
  await win.keyboard.press('Escape')
  await win.waitForTimeout(400)
  check((await drawer.getAttribute('inert')) !== null, 'Esc closes the drawer')

  // ── the song menu: ⋯, right-click and the menu key open the same menu ──
  const menuBox = win.getByRole('menu')
  await win.getByRole('option', { name: /Song 5/ }).click({ button: 'right' })
  await menuBox.waitFor()
  const labels = await menuBox.getByRole('menuitem').allTextContents()
  check(labels.join('|') === 'Play next|Add to queue|Add to mix ▸|Go to artist|Go to album|Remove album from library|Copy link', `right-click opens the song menu (${labels.join(', ')})`)
  const box = await menuBox.boundingBox()
  const vp = await win.evaluate(() => [innerWidth, innerHeight])
  check(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp[0] && box.y + box.height <= vp[1], 'the menu stays inside the window')
  await win.keyboard.press('ArrowDown')
  await win.keyboard.press('Enter')
  await win.getByText('Song 5 added to the queue').waitFor()
  await win.getByRole('option', { name: /Song 2/ }).hover()
  await win.locator('.song .more').nth(1).click()
  await menuBox.getByRole('menuitem', { name: 'Play next' }).click()
  await win.waitForTimeout(900) // (the queue is saved to niben half a second after the last change)
  check(fake.myQueue.map((t) => t.name).join(',') === 'Song 2,Song 5', `Play next and Add to queue land in the right places (${fake.myQueue.map((t) => t.name).join(',')})`)
  await win.getByRole('option', { name: /Song 3/ }).focus()
  await win.keyboard.press('Shift+F10')
  await menuBox.waitFor()
  await win.keyboard.press('Escape')
  await win.waitForTimeout(100)
  const backOn = await win.evaluate(() => document.activeElement?.textContent ?? '')
  check(!(await menuBox.count()) && backOn.includes('Song 3'), 'Shift+F10 opens it from the keyboard; Esc closes it and focus goes back to the song')
  await win.getByRole('option', { name: /Song 1/ }).click({ button: 'right' })
  await menuBox.getByRole('menuitem', { name: 'Copy link' }).click()
  await win.getByText('Link copied').waitFor()
  const copied = await app.evaluate(({ clipboard }) => clipboard.readText())
  check(copied === 'https://open.spotify.com/track/1111111111aaaaaa0001', `Copy link copies the Spotify link (${copied})`)

  // ── mixes: your playlists as CDs; a mix's columns; make, name, fill, trim and reorder one ──
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Mixes' }).click()
  await win.getByRole('heading', { name: 'Mixes', level: 1 }).waitFor()
  const mixNames = await win.locator('.grid .name').allTextContents()
  check(mixNames.join('|') === 'Road trip|Sunday|Their hits', `Mixes shows your playlists, yours first (${mixNames.join(', ')})`)
  check((await win.locator('aside.side .item .name').allTextContents()).join('|') === 'Road trip|Sunday|Their hits', 'the sidebar list follows the Mixes chip')
  const marker = await win.evaluate(async () => {
    await document.fonts.ready
    const jname = document.querySelector('.grid .jname')
    return [jname?.textContent, getComputedStyle(jname).fontFamily, document.fonts.check('16px "Permanent Marker"')]
  })
  check(marker[0] === 'Road trip' && marker[1].startsWith('"Permanent Marker"') && marker[2], `a mix's name is written on its case in Permanent Marker, bundled (${marker[0]})`)
  await win.waitForTimeout(400)
  await win.screenshot({ path: join(shots, '9-mixes.png') })
  await win.getByRole('button', { name: /^Sunday, 6 songs/ }).click()
  await win.getByRole('heading', { name: 'Sunday', level: 1 }).waitFor()
  const heads = await win.locator('.table .head > span').allTextContents()
  check(heads.join('|') === '#|Title|Album|Date added|⏱|', `a mix has Spotify's columns (${heads.filter(Boolean).join(', ')})`)
  await win.getByRole('option', { name: /Song 3/ }).dblclick()
  await win.waitForTimeout(200)
  check(fake.plays.at(-1)?.uri === 'spotify:playlist:9999999999mixmixmixx' && fake.plays.at(-1)?.track === 'spotify:track:1111111111aaaaaa0003', 'double-click plays the mix from that song')
  // pick Song 2 and 3, then move Song 1 below them by its grip: the same songs stay picked, and nothing is carried
  await win.getByRole('option', { name: /Song 2/ }).click()
  await win.getByRole('option', { name: /Song 3/ }).click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] })
  await win.locator('.track').nth(0).hover()
  const grip = await win.locator('.track').nth(0).locator('.grip').boundingBox()
  const row2 = await win.locator('.track').nth(2).boundingBox()
  await win.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await win.mouse.down()
  await win.mouse.move(grip.x + 10, grip.y + 14, { steps: 4 })
  const hintWhileMoving = await win.locator('.drop-hint').count()
  await win.mouse.move(row2.x + 60, row2.y + row2.height / 2, { steps: 8 })
  await win.mouse.up()
  await win.waitForTimeout(300)
  check(JSON.stringify(fake.mixChanges.at(-1)) === JSON.stringify({ action: 'spotify_playlist_move', playlist: 'spotify:playlist:9999999999mixmixmixx', from: 0, to: 2 }), 'dragging a song by its grip moves it in the mix')
  check(hintWhileMoving === 0, 'moving a song by its grip carries nothing (the sidebar stays as it is, no copy can land on a mix)')
  const pickedAfterMove = await win.locator('.track.sel .name').allTextContents()
  check(pickedAfterMove.join(',') === 'Song 2,Song 3', `picked songs stay picked when they move (${pickedAfterMove.join(', ')})`)
  await win.getByRole('option', { name: /Song 6/ }).click({ button: 'right' })
  await win.waitForTimeout(300)
  check((await win.getByRole('menu').count()) === 1, 'right-clicking a row that is partly out of view keeps its menu open (the row scrolls in)')
  await win.getByRole('menu').getByRole('menuitem', { name: 'Remove from this mix' }).click()
  await win.getByText('Song 6 taken out of Sunday').waitFor()
  check(!(await win.getByRole('option', { name: /Song 6/ }).count()), '"Remove from this mix" takes the song out')
  await win.waitForTimeout(400)
  await win.screenshot({ path: join(shots, '10-mix.png') })

  await win.getByRole('button', { name: 'New mix' }).first().click()
  const rename = win.getByLabel('Mix name')
  await rename.waitFor()
  check((await rename.inputValue()) === 'New mix', '+ makes a new mix and opens its name to type over')
  await rename.fill('Night drive')
  await win.keyboard.press('Enter')
  await win.getByRole('heading', { name: 'Night drive', level: 1 }).waitFor()
  check(fake.mixChanges.some((c) => c.action === 'spotify_playlist_rename' && c.name === 'Night drive'), 'the name is saved to Spotify')

  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()
  await win.getByRole('option', { name: /Song 2/ }).click({ button: 'right' })
  await win.getByRole('menu').getByRole('menuitem', { name: 'Add to mix ▸' }).click()
  await win.getByRole('menu').getByRole('menuitem', { name: 'Night drive' }).click()
  await win.getByText('Song 2 added to Night drive').waitFor()
  check(fake.mixChanges.at(-1)?.action === 'spotify_playlist_add' && fake.mixChanges.at(-1)?.uri === 'spotify:track:1111111111aaaaaa0002', '"Add to mix ▸" puts the song on the mix')
  // with the mix open, a song added from elsewhere (the queue's Now playing) shows up there and then
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Mixes' }).click()
  await win.locator('aside.side').getByRole('button', { name: /Night drive/ }).click()
  await win.getByRole('heading', { name: 'Night drive', level: 1 }).waitFor()
  await win.getByRole('option', { name: /Song 2/ }).waitFor()
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  await win.getByRole('complementary', { name: 'Queue' }).locator('.now .song').click({ button: 'right' })
  await win.getByRole('menu').getByRole('menuitem', { name: 'Add to mix ▸' }).click()
  await win.getByRole('menu').getByRole('menuitem', { name: 'Night drive' }).click()
  await win.keyboard.press('Escape')
  await win.getByRole('option', { name: /Song 1/ }).waitFor()
  check((await win.getByRole('listbox', { name: 'Night drive: songs' }).getByRole('option').count()) === 2, 'an open mix shows a song added from anywhere at once')
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()

  // ── picking several songs (#9) ──
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  await win.getByRole('option', { name: /Song 1/ }).click()
  await win.getByRole('option', { name: /Song 3/ }).click({ modifiers: ['Shift'] })
  await win.getByRole('option', { name: /Song 5/ }).click({ modifiers: [mod] })
  const bar = win.getByRole('toolbar', { name: /picked/ })
  await win.waitForTimeout(300)
  await win.screenshot({ path: join(shots, '11-picked.png') })
  check((await bar.getAttribute('aria-label')) === '4 songs picked', 'Shift-click picks a run, Ctrl/Cmd-click adds one (4 picked)')
  await win.getByRole('option', { name: /Song 2/ }).click({ button: 'right' })
  const manyMenu = await win.getByRole('menu').getByRole('menuitem').allTextContents()
  check(manyMenu.join('|') === 'Play next|Add to queue|Add to mix ▸', `right-clicking a picked song opens the menu for all of them (${manyMenu.join(', ')})`)
  await win.keyboard.press('Escape')
  await bar.getByRole('button', { name: 'Add to queue' }).click()
  await win.getByText('4 songs added to the queue').waitFor()
  await win.waitForTimeout(800)
  check(fake.myQueue.slice(-4).map((t) => t.name).join(',') === 'Song 1,Song 2,Song 3,Song 5', 'the selection bar adds them all, in order')
  await win.getByRole('option', { name: /Song 2/ }).focus()
  await win.keyboard.press('Escape')
  check(!(await bar.count()), 'Esc clears the selection')
  await win.getByRole('option', { name: /Song 1/ }).click()
  await win.getByRole('option', { name: /Song 2/ }).click({ modifiers: [mod] })
  await win.evaluate(() => document.activeElement.blur())
  await win.keyboard.press('Escape')
  check(!(await bar.count()), 'Esc clears the selection with the focus off the songs too')
  await win.getByRole('option', { name: /Song 1/ }).click()
  await win.getByRole('option', { name: /Song 2/ }).click({ modifiers: [mod] })
  await bar.waitFor()
  await win.getByRole('heading', { name: /^Side A/ }).click()
  check(!(await bar.count()), 'a click on empty space clears the selection')

  // ── dragging songs and records onto a mix (#8): the sidebar shows your mixes while you carry them ──
  async function carry(source, targetName) {
    const from = await source.boundingBox()
    await win.mouse.move(from.x + 20, from.y + from.height / 2)
    await win.mouse.down()
    await win.mouse.move(from.x + 40, from.y + from.height / 2 + 8, { steps: 4 })
    const target = win.locator('aside.side .item').filter({ hasText: targetName })
    await target.waitFor()
    const to = await target.boundingBox()
    await win.mouse.move(to.x + 30, to.y + to.height / 2, { steps: 8 })
    await win.mouse.move(to.x + 34, to.y + to.height / 2, { steps: 2 })
    await win.waitForTimeout(150)
    const lit = await target.evaluate((el) => el.classList.contains('over'))
    await win.mouse.up()
    return lit
  }
  const before = fake.mixChanges.length
  const lit = await carry(win.getByRole('option', { name: /Song 4/ }), 'Sunday')
  await win.getByText('Song 4 added to Sunday').waitFor()
  check(lit && fake.mixChanges.length === before + 1 && fake.mixChanges.at(-1).uri === 'spotify:track:1111111111aaaaaa0004', 'a song dragged onto a mix in the sidebar goes on it (the mix lights up)')
  check((await win.locator('aside.side .item .name').first().textContent()) === 'Abbey Road', 'after the drop the sidebar shows the records again')
  const blue = (n) => `spotify:track:1111111111aaaaaa000${n}`
  await win.getByRole('option', { name: /Song 1/ }).click()
  await win.getByRole('option', { name: /Song 3/ }).click({ modifiers: [mod] })
  await win.getByRole('option', { name: /Song 6/ }).click({ modifiers: [mod] })
  const n1 = fake.mixChanges.length
  await carry(win.getByRole('option', { name: /Song 3/ }), 'Sunday')
  await win.getByText('3 songs added to Sunday').waitFor()
  check(fake.mixChanges.slice(n1).map((c) => c.uri).join(',') === [blue(1), blue(3), blue(6)].join(','), 'dragging a selection onto a mix adds them all, in order')
  await win.keyboard.press('Escape')

  // a record carried from the sidebar and let go somewhere else: the drag ends there (the sidebar shows records again),
  // and nothing is left carried for a later drop (a file from the desktop) to add
  const sideRecord = win.locator('aside.side').getByRole('button', { name: /^Abbey Road/ })
  const sr = await sideRecord.boundingBox()
  await win.mouse.move(sr.x + 20, sr.y + sr.height / 2)
  await win.mouse.down()
  await win.mouse.move(sr.x + 40, sr.y + sr.height / 2 + 8, { steps: 4 })
  await win.locator('.drop-hint').waitFor()
  const page = await win.getByRole('heading', { name: 'Blue', level: 1 }).boundingBox()
  await win.mouse.move(page.x + 40, page.y + 10, { steps: 8 })
  await win.mouse.up()
  await win.waitForTimeout(200)
  check(!(await win.locator('.drop-hint').count()) && (await win.locator('aside.side .item .name').first().isVisible()), 'a record carried from the sidebar and let go elsewhere: the sidebar goes back to the records')
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Mixes' }).click()
  await win.getByRole('heading', { name: 'Mixes', level: 1 }).waitFor()
  const n2 = fake.mixChanges.length
  await win.locator('.grid li').filter({ hasText: 'Sunday' }).evaluate((li) => {
    const dt = new DataTransfer()
    dt.items.add(new File(['x'], 'song.mp3', { type: 'audio/mpeg' }))
    li.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }))
    li.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  })
  await win.waitForTimeout(400)
  check(fake.mixChanges.length === n2, 'a file dropped on a mix afterwards adds nothing')
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Records' }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  const n0 = fake.mixChanges.length
  await carry(win.locator('.crate .pull').nth(0), 'Road trip')
  await win.getByText('6 songs added to Road trip').waitFor()
  const abbey = [1, 2, 3, 4, 5, 6].map((n) => `spotify:track:2222222222bbbbbb000${n}`)
  check(fake.mixChanges.slice(n0).map((c) => c.uri).join(',') === abbey.join(','), 'a record dragged from the crate puts all its songs on the mix, in order')
  // a record Spotify only sends part of is not half-added
  fake.trackTrouble.set('3333333333cccccccccc', 'partial')
  const n3 = fake.mixChanges.length
  await carry(win.locator('.crate .pull').nth(2), 'Road trip')
  await win.getByText("Spotify only sent some of Kind of Blue's songs, so none were added.", { exact: false }).waitFor()
  check(fake.mixChanges.length === n3, 'a record Spotify only partly sends is not added, and it says so')
  fake.trackTrouble.delete('3333333333cccccccccc')

  // ── Burn to CD (#10): the songs waiting in the queue become a mix (not the one already handed to Spotify) ──
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  const qd = win.getByRole('complementary', { name: 'Queue' })
  await emit(win, 2, 178000) // near the end of a song: the first queued song goes to Spotify
  await win.waitForFunction(() => document.querySelector('.queued .row.fixed'))
  const waiting = fake.myQueue.slice(1).map((t) => t.uri)
  const nb = fake.mixChanges.length
  await qd.getByRole('button', { name: 'Burn to CD' }).click()
  await win.getByLabel('Mix name').waitFor()
  const burnedNow = fake.mixChanges.slice(nb)
  const burned = burnedNow[0]
  check(burned?.action === 'spotify_playlist_create' && /^Burned \d+ \w+$/.test(burned.name) && (await win.getByLabel('Mix name').inputValue()) === burned.name, `Burn to CD makes a mix of the queue (${burned?.name}) and opens it to be named`)
  check(burnedNow.slice(1).map((c) => c.uri).join(',') === waiting.join(',') && burnedNow.slice(1).every((c) => c.action === 'spotify_playlist_add' && c.playlist === burnedNow.find((x) => x.uri)?.playlist), `the ${waiting.length} waiting songs are on it, in order (not the one already on its way)`)
  await win.keyboard.press('Escape')
  // a second burn the same day gets its own name; if Spotify stops taking songs partway, the mix still opens and says so
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  fake.refuseAddsAfter = 2
  const nf = fake.mixChanges.length
  await qd.getByRole('button', { name: 'Burn to CD' }).click()
  await win.getByLabel('Mix name').waitFor()
  fake.refuseAddsAfter = null
  const second = fake.mixChanges[nf]
  check(second?.name === `${burned.name} (2)` && (await win.getByLabel('Mix name').inputValue()) === second.name, `a second burn that day is ${second?.name}, and it opens even though Spotify stopped partway`)
  await win.getByText(`Only 2 of ${waiting.length} songs went on ${second.name}. Spotify svarte med feil (500).`).waitFor()
  check(true, 'a burn that stops partway says how many songs are on the mix')
  await win.keyboard.press('Escape')
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Records' }).click()
  await win.locator('aside.side').getByRole('button', { name: /^Blue/ }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()

  // ── an album Spotify won't show: a clear message, not an empty record ──
  fake.trackTrouble.set('3333333333cccccccccc', 'hidden')
  await win.getByRole('button', { name: 'Kind of Blue Miles Davis' }).click()
  await win.getByRole('heading', { name: 'Kind of Blue', level: 1 }).waitFor()
  const hiddenMsg = await win.locator('main').getByRole('alert').textContent()
  check(hiddenMsg.includes("won't show this album's songs"), 'an album Spotify hides says so (no empty sides)')
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()

  // ── back / forward ──
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  await win.getByRole('button', { name: 'Forward', exact: true }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()
  check(true, 'back and forward walk the view history')

  // ── a narrow window: the sidebar folds into nav chips ──
  await win.setViewportSize({ width: 420, height: 800 })
  await win.waitForTimeout(400)
  const sideVisible = await win.locator('aside.side').isVisible()
  await win.getByRole('navigation', { name: 'Library' }).getByRole('button', { name: 'Records' }).waitFor()
  const narrowOut = await win.getByRole('navigation', { name: 'Library' }).getByRole('button', { name: 'Log out' }).isVisible()
  const narrowQueue = await win.locator('.peek').getByRole('button', { name: 'Queue' }).isVisible()
  check(!sideVisible && narrowOut && narrowQueue, 'in a narrow window the sidebar becomes nav chips (with Log out), the card keeps its queue button')
  await win.screenshot({ path: join(shots, '4-narrow.png') })
  await win.getByRole('navigation', { name: 'Library' }).getByRole('button', { name: 'Records' }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  await win.screenshot({ path: join(shots, '5-narrow-records.png') })
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()

  // ── relaunch: still logged in, back on the album ──
  await win.evaluate(() => localStorage.setItem('nibify:listening:kari', 'intentional')) // (Tune the room, #16, sets this)
  await app.close()
  ;({ app, win } = await launch())
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()
  check(fake.loginAttempts === 2, 'after a restart: still logged in (no new login) and back on the last view')
  check((await win.evaluate(() => localStorage.getItem('nibify:volume'))) === '0.3', 'the volume is remembered between launches')

  // ── from the menu: go to the artist, remove and save an album ──
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  const drawer2 = win.getByRole('complementary', { name: 'Queue' })
  const menu2 = win.getByRole('menu')
  await drawer2.getByRole('button', { name: 'More options for Song 2' }).first().click()
  await menu2.waitFor()
  await win.keyboard.press('Escape')
  await win.waitForTimeout(200)
  check(!(await menu2.count()) && (await drawer2.getAttribute('inert')) === null, 'Esc on a menu over the queue closes only the menu')
  await drawer2.getByRole('button', { name: 'More options for Song 2' }).first().click()
  await menu2.getByRole('menuitem', { name: 'Go to artist' }).click()
  await win.getByRole('heading', { name: 'Someone', level: 1 }).waitFor()
  check(true, 'Go to artist opens the artist')
  await win.keyboard.press('Escape')
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('heading', { name: 'Blue', level: 1 }).waitFor()
  await win.getByRole('option', { name: /Song 6/ }).click({ button: 'right' })
  await menu2.getByRole('menuitem', { name: 'Remove album from library' }).click()
  await win.getByText('Blue removed from your library').waitFor()
  const left = await win.locator('aside.side .item .name').allTextContents()
  check(!left.includes('Blue') && (await win.getByRole('heading', { name: 'Blue', level: 1 }).count()) === 1, `Remove album takes it out of your library at once, and its page stays (${left.join(', ')})`)
  await win.getByRole('button', { name: 'Save it again' }).click()
  await win.getByText('is back in your library').waitFor()
  check((await win.locator('aside.side .item').count()) === 3, '"Save it again" puts it back')
  await win.getByRole('option', { name: /Song 6/ }).click({ button: 'right' })
  await menu2.getByRole('menuitem', { name: 'Remove album from library' }).click()
  await win.getByRole('button', { name: 'Save it again' }).waitFor()
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  await drawer2.getByRole('button', { name: 'More options for Song 2' }).first().click()
  await menu2.getByRole('menuitem', { name: 'Save album to library' }).click()
  await win.getByText('Album saved to your library').waitFor()
  check((await win.locator('aside.side .item').count()) === 3, 'Save album puts it back in your library')
  await win.keyboard.press('Escape')

  // ── Intentional listening: a record played to its end shows the end page (#27) ──
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  await win.getByRole('complementary', { name: 'Queue' }).getByRole('button', { name: 'Clear' }).click()
  await win.keyboard.press('Escape')
  await win.waitForTimeout(800)
  await emit(win, 2, 1000) // (the song already handed to Spotify plays, and leaves the queue)
  await win.waitForTimeout(1200)
  check(fake.myQueue.length === 0, 'the queue is empty before the record ends')
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Records' }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  await emit(win, 1, 30000)
  await win.locator('.peek .disc.spin').waitFor()
  await win.locator('.peek').getByRole('button', { name: 'Next' }).click() // before half the song: a skip
  await win.waitForTimeout(200)
  await emit(win, 2, 120000)
  await win.locator('.peek').getByRole('button', { name: 'Next' }).click() // past half: not a skip
  await win.waitForTimeout(200)
  const playsBefore = fake.plays.length
  await emit(win, 6, 182500)
  await win.waitForTimeout(1500)
  await emit(win, 6, 0, 184000, { paused: true })
  await win.getByRole('heading', { name: 'That was the whole record.', level: 1 }).waitFor()
  const endText = await win.locator('.after p').allTextContents()
  check(endText[0] === 'Blue, Joni Mitchell. 18 minutes, 1 skipped.' && endText[1] === 'Nothing plays next unless you choose it.', `the end page says how long it was and how many songs were skipped (${endText[0]})`)
  await win.waitForTimeout(500)
  check(fake.plays.length === playsBefore && fake.controls.filter((c) => c.op === 'next').length >= 2, 'nothing else starts playing')
  const picks = await win.getByRole('group', { name: 'Pick another record' }).getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  check(picks.length === 2 && !picks.some((p) => p.startsWith('Blue by')) && new Set(picks).size === 2, `it offers other records from your library to pick (${picks.join(', ')})`)
  await win.screenshot({ path: join(shots, '13-the-end.png') })
  await win.setViewportSize({ width: 420, height: 800 })
  await win.waitForTimeout(400)
  await win.screenshot({ path: join(shots, '14-the-end-narrow.png') })
  await win.setViewportSize({ width: 1000, height: 700 })
  await win.getByRole('button', { name: 'Kind of Blue by Miles Davis' }).click()
  await win.getByRole('heading', { name: 'Kind of Blue', level: 1 }).waitFor()
  check(true, 'a pick opens its album')
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.getByRole('button', { name: 'Sit in the quiet' }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  check(fake.plays.length === playsBefore, '"Sit in the quiet" goes to Records, and still nothing plays')

  // a song queued in the record's last seconds: when the record runs out, it plays (no end page, no silence)
  await emit(win, 6, 182000)
  await win.waitForTimeout(300)
  fake.myQueue = [{ uri: 'spotify:track:3333333333cccccc0001', name: 'Song 1', artist: 'Someone', ms: 181000 }]
  await win.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await win.waitForTimeout(400)
  const nextsBefore = fake.controls.filter((c) => c.op === 'next').length
  await emit(win, 6, 0, 184000, { paused: true })
  await win.waitForTimeout(800)
  check(fake.enqueued.at(-1) === 'spotify:track:3333333333cccccc0001' && fake.controls.filter((c) => c.op === 'next').length === nextsBefore + 1 && (await win.getByRole('heading', { name: 'Records', level: 1 }).count()) === 1, 'a song still queued when the record runs out is handed over and played, instead of the end page')

  // ── search (#11): Ctrl K from anywhere; top result, songs, artists, albums, mixes; chips; ticks; recent ──
  await win.keyboard.press('Escape')
  await win.waitForTimeout(300)
  const sbox = win.getByRole('searchbox', { name: 'Search all of Spotify' })
  const qdrawer = win.getByRole('complementary', { name: 'Queue' })
  if ((await qdrawer.getAttribute('inert')) === null) await win.keyboard.press('Escape')
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Records' }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  await win.keyboard.press('Control+K')
  await win.getByRole('heading', { name: 'Search', level: 1 }).waitFor()
  check(await sbox.evaluate((el) => el === document.activeElement), 'Ctrl K opens search with the box focused')
  await sbox.fill('blue')
  await win.getByRole('heading', { name: 'Top result' }).waitFor()
  await win.locator('.topres h3').filter({ hasText: 'The Blue Nile' }).waitFor()
  const sections = await win.locator('.searchpage .sec-h').allTextContents()
  check(sections.join('|') === 'Top result|Songs|Artists|Albums|Mixes', `results are grouped as in the draft (${sections.join(', ')})`)
  check((await win.locator('.topres h3').textContent()) === 'The Blue Nile', 'an artist whose name starts with the words is the top result')
  const albumCards = await win.locator('.searchpage .card').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')).filter((l) => / by /.test(l ?? '')))
  check(albumCards.join('|') === 'Blue by Joni Mitchell, in your library|Blue Lines by Massive Attack|Blue Train by John Coltrane|Kind of Blue by Miles Davis, in your library', `albums you own carry the brass tick (${albumCards.join(', ')})`)
  check((await win.locator('.searchpage .card .own').count()) === 2, 'only those two have a tick')
  await win.waitForTimeout(300)
  await win.screenshot({ path: join(shots, '12-search.png') })

  const chips = win.getByRole('group', { name: 'Show' })
  await chips.getByRole('button', { name: 'Albums' }).click()
  check(!(await win.getByRole('heading', { name: 'Top result' }).count()) && (await win.locator('.searchpage .card').count()) === 4, 'the Albums chip shows only albums')
  await chips.getByRole('button', { name: 'In my library' }).click()
  const mineAlbums = await win.locator('.searchpage .card b').allTextContents()
  const mineSongs = await win.locator('.searchpage [role=option] .t1').allTextContents()
  check(mineAlbums.join('|') === 'Blue|Kind of Blue' && mineSongs.join('|') === 'Song 1|Song 2|Song 3|Song 4', `In my library keeps only what you own (${mineAlbums.join(', ')}; ${mineSongs.length} songs)`)
  await chips.getByRole('button', { name: 'Songs' }).click()
  const allSongs = await win.locator('.searchpage [role=option] .t1').allTextContents()
  check(allSongs.length === 7 && allSongs[0] === 'Blue Train', `the Songs chip lists every song found (${allSongs.length})`)

  // a slow answer to an older search never covers a newer one, not even while the newer one waits for typing to stop;
  // Enter on a search already on its way doesn't ask again
  await chips.getByRole('button', { name: 'All' }).click()
  await win.locator('.topres h3').filter({ hasText: 'The Blue Nile' }).waitFor()
  await win.evaluate(() => {
    window.__tops = []
    new MutationObserver(() => window.__tops.push(document.querySelector('.topres h3')?.textContent)).observe(document.querySelector('main'), { subtree: true, childList: true, characterData: true })
  })
  fake.searchDelay.set('kind', 300)
  fake.searchDelay.set('train', 900)
  const asks = fake.searched.length
  await sbox.fill('kind')
  await win.waitForTimeout(330)
  for (const q of ['tr', 'tra', 'trai', 'train']) {
    await sbox.fill(q)
    await win.waitForTimeout(150)
  }
  await win.waitForTimeout(500)
  await win.keyboard.press('Enter')
  await win.locator('.topres h3').filter({ hasText: 'Blue Train' }).waitFor()
  const tops = await win.evaluate(() => window.__tops)
  check(fake.searched.slice(asks).join(',') === 'kind,train', `the older search was asked (${fake.searched.slice(asks).join(', ')}), and Enter didn't ask again`)
  check(!tops.includes('Kind of Blue'), 'a slow answer to an earlier search never shows, even while the next one waits for typing to stop')
  fake.searchDelay.clear()

  // niben's own trouble is shown as it says it: too many searches, a lapsed Spotify connection
  fake.searchRateLimited = true
  await sbox.fill('coltrane')
  await win.getByRole('alert').filter({ hasText: 'For mange søk – vent litt.' }).waitFor()
  fake.searchRateLimited = false
  fake.setSpotifyConnected(false)
  await sbox.fill('coltran')
  await win.getByRole('alert').filter({ hasText: 'Spotify-tilkoblingen har gått ut. Koble til på nytt.' }).waitFor()
  fake.setSpotifyConnected(true)
  await sbox.fill('train')
  await win.keyboard.press('Enter')
  await win.locator('.topres h3').filter({ hasText: 'Blue Train' }).waitFor()
  check(true, "a refused search shows niben's message (429, 409), and the next one works again")

  // several songs picked in search results, then a song played from search plays alone and the queue follows
  // (the song handed to Spotify earlier starts playing first, so the queue is free again)
  const onItsWay = fake.enqueued.at(-1)
  await win.evaluate((uri) => window.__fakePlayer.l.player_state_changed({
    paused: false, position: 1000, duration: 184000, shuffle: false, repeat_mode: 0, context: { uri: null },
    track_window: { current_track: { uri, name: 'Earlier', album: { name: 'Blue', uri: 'spotify:album:1111111111aaaaaaaaaa', images: [] }, artists: [{ name: 'Joni Mitchell' }] }, next_tracks: [] },
  }), onItsWay)
  await win.locator('.peek').getByRole('button', { name: 'Queue' }).click()
  await win.waitForTimeout(300)
  if (await qdrawer.getByRole('button', { name: 'Clear' }).count()) await qdrawer.getByRole('button', { name: 'Clear' }).click()
  await win.keyboard.press('Escape')
  await sbox.fill('blue')
  await win.locator('.topres h3').filter({ hasText: 'The Blue Nile' }).waitFor()
  await chips.getByRole('button', { name: 'Songs' }).click()
  await win.getByRole('option', { name: /Blue Lines/ }).click()
  await win.getByRole('option', { name: /Song 2/ }).click({ modifiers: ['Shift'] })
  const pickBar = win.getByRole('toolbar', { name: /picked/ })
  check((await pickBar.getAttribute('aria-label')) === '3 songs picked', 'Shift-click picks a run of songs in search results too')
  await pickBar.getByRole('button', { name: 'Add to queue' }).click()
  await win.getByText('3 songs added to the queue').waitFor()
  await win.keyboard.press('Escape')
  await win.getByRole('option', { name: /Blue Train/ }).dblclick()
  await win.waitForTimeout(300)
  const solo = fake.plays.at(-1)
  check(solo?.uri === 'spotify:track:5555555555eeeeee0001' && !solo.track, 'double-clicking a song in search plays that song alone')
  await win.evaluate(() => window.__fakePlayer.l.player_state_changed({
    paused: false, position: 178000, duration: 184000, shuffle: false, repeat_mode: 0, context: { uri: null },
    track_window: { current_track: { uri: 'spotify:track:5555555555eeeeee0001', name: 'Blue Train', album: { name: 'Blue Train', uri: 'spotify:album:5555555555eeeeeeeeee', images: [] }, artists: [{ name: 'John Coltrane' }] }, next_tracks: [] },
  }))
  await win.waitForTimeout(1500)
  check(fake.enqueued.at(-1) === 'spotify:track:4444444444dddddd0001', `near its end, the queue carries on (${fake.enqueued.at(-1)})`)

  // save an album found by search: it shows up in Records with a "new" flag
  await chips.getByRole('button', { name: 'All' }).click()
  await win.getByRole('button', { name: 'Blue Train by John Coltrane', exact: true }).click()
  await win.getByRole('heading', { name: 'Blue Train', level: 1 }).waitFor()
  await win.getByRole('option', { name: /Song 1/ }).waitFor()
  await win.getByRole('button', { name: 'Save to library' }).click()
  await win.getByText("Blue Train saved. It's in Records, marked new.").waitFor()
  check(!(await win.getByRole('button', { name: 'Save to library' }).count()), 'Save to library on an album from search saves it')
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Records' }).click()
  await win.getByRole('button', { name: 'Blue Train by John Coltrane, 1958, new' }).waitFor()
  check((await win.locator('.crate .newf').count()) >= 1, 'the saved album stands in Records with a "new" flag')
  await win.waitForTimeout(300)
  await win.screenshot({ path: join(shots, '13-records-new.png') })

  // recent searches, with the sbox empty; a mix you own gets the tick too
  await win.keyboard.press('Control+K')
  await sbox.fill('')
  await win.getByRole('heading', { name: 'Recent searches' }).waitFor()
  const recent = await win.locator('.lchips.recent button:not(.qlink)').allTextContents()
  check(recent.join('|') === 'blue|train', `recent searches are remembered, newest first (${recent.join(', ')})`)
  await win.waitForTimeout(200)
  await win.screenshot({ path: join(shots, '14-search-recent.png') })
  await win.locator('.lchips.recent button').filter({ hasText: 'train' }).click()
  await win.locator('.topres h3').filter({ hasText: 'Blue Train' }).waitFor()
  check((await sbox.inputValue()) === 'train', 'a recent search runs again in one click')
  await sbox.fill('sunday')
  await win.getByRole('button', { name: 'Sunday, mix, in your library' }).waitFor()
  check(true, 'a mix you own carries the tick')
  await win.getByRole('button', { name: 'Back', exact: true }).click()
  await win.keyboard.press('Control+K')
  check(await sbox.evaluate((el) => el === document.activeElement && el.selectionEnd - el.selectionStart === el.value.length), 'Ctrl K selects what is in the box')

  // Tab into the box doesn't leave the page; typing does
  await win.getByRole('navigation', { name: 'Library shelves' }).getByRole('button', { name: 'Records' }).click()
  await sbox.focus()
  await win.waitForTimeout(200)
  check((await win.getByRole('heading', { name: 'Records', level: 1 }).count()) === 1, 'moving the focus into the search box stays on the page')

  const kept = await win.evaluate(() => JSON.parse(localStorage.getItem('nibify:recent-searches:kari') ?? '[]'))
  await win.getByRole('button', { name: 'Log out' }).click()
  await win.getByRole('button', { name: 'Log in' }).waitFor()
  check(true, 'log out returns to the login screen')
  // recent searches are each login's own, and wait for its next login
  await win.getByLabel('Username').fill('')
  await win.getByLabel('Password').fill('owner-pw')
  await win.getByRole('button', { name: 'Log in' }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  await win.keyboard.press('Control+K')
  await win.getByRole('heading', { name: 'Recent searches' }).waitFor()
  check((await sbox.inputValue()) === '' && (await win.locator('.lchips.recent').count()) === 0, "another login has none of kari's searches (and an empty box)")
  await win.getByRole('button', { name: 'Log out' }).click()
  await win.getByLabel('Username').fill('kari')
  await win.getByLabel('Password').fill('kari-pw')
  await win.getByRole('button', { name: 'Log in' }).click()
  await win.getByRole('heading', { name: 'Records', level: 1 }).waitFor()
  await win.keyboard.press('Control+K')
  const again = await win.locator('.lchips.recent button:not(.qlink)').allTextContents()
  check(kept.length > 0 && again.join('|') === kept.join('|'), `logging in again brings kari's recent searches back (${again.join(', ')})`)
  await win.getByRole('button', { name: 'Log out' }).click()
  await win.getByRole('button', { name: 'Log in' }).waitFor()
  await app.close()
  check(fetchedFonts.length === 0, `nothing is fetched from Google${fetchedFonts.length ? ': ' + fetchedFonts.join(' ') : ''}`)
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
} catch (e) {
  failed = true
  console.error(e.message)
} finally {
  server.close()
}
process.exit(failed ? 1 : 0)
