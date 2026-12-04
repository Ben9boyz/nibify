// End-to-end: the built app against a fake niben server, with Spotify's player script swapped for a fake.
// Walks the ticket's path: log in → saved albums listed → click one → the server is asked to play it on
// the app's own device. Then a restart: still logged in.
//   npm run test:e2e        (on Linux without a display: xvfb-run -a npm run test:e2e)
import { createServer } from 'node:http'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright'
import { FakeNiben, sampleAlbums } from '../fakeNiben.ts'

const DEVICE = 'e2edevice0000000000000001'
const FAKE_SDK = `
  window.Spotify = { Player: class {
    constructor(o) { this.o = o; this.l = {}; window.__fakePlayer = this }
    addListener(e, f) { this.l[e] = f; return true }
    async connect() { this.o.getOAuthToken(() => {}); setTimeout(() => this.l.ready?.({ device_id: '${DEVICE}' }), 50); return true }
    disconnect() {} async activateElement() {} async togglePlay() {} async nextTrack() {}
  } };
  window.onSpotifyWebPlaybackSDKReady();`

const fake = new FakeNiben({ albums: sampleAlbums })
const server = createServer(async (req, res) => {
  const chunks = []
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

const env = { ...process.env, NIBEN_URL, NIBIFY_USER_DATA: profile }
delete env.NODE_OPTIONS
delete env.ELECTRON_RENDERER_URL

async function launch() {
  const app = await electron.launch({ args: ['--no-sandbox', '.'], env })
  const win = await app.firstWindow()
  await win.route('https://sdk.scdn.co/**', (route) => route.fulfill({ contentType: 'text/javascript', body: FAKE_SDK }))
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  win.on('pageerror', (e) => errors.push(String(e)))
  await win.setViewportSize({ width: 1000, height: 700 }).catch(() => {})
  return { app, win }
}

const errors = []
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
  await win.getByRole('heading', { name: 'Your library' }).waitFor()
  const names = await win.locator('.crate .name').allTextContents()
  check(names.join('|') === 'Abbey Road|Blue|Kind of Blue', `saved albums listed A–Z by artist (${names.join(', ')})`)

  await win.getByText('Ready. Pick a record.').waitFor()
  check(true, 'the in-app player reports ready')
  await win.getByRole('button', { name: 'Play Blue by Joni Mitchell' }).click()
  await win.waitForFunction(() => document.querySelector('.row.on .name')?.textContent === 'Blue')
  check(fake.plays.length === 1 && fake.plays[0].uri === sampleAlbums[0].uri && fake.plays[0].device === DEVICE, 'clicking a record asks niben to play it on the app device')
  // Spotify reports it playing: the record spins on its own spindle (it once orbited the sleeve instead)
  await win.evaluate((uri) => window.__fakePlayer.l.player_state_changed({
    paused: false, position: 0, duration: 1, context: { uri },
    track_window: { current_track: { uri: 'spotify:track:x', name: 'A Case of You', album: { name: 'Blue', uri, images: [] }, artists: [{ name: 'Joni Mitchell' }] } },
  }), sampleAlbums[0].uri)
  await win.locator('.row.on .disc.spin').waitFor()
  await win.waitForTimeout(500) // (let the record finish sliding out)
  const centres = []
  for (let i = 0; i < 6; i++) {
    centres.push(await win.locator('.row.on .disc').evaluate((el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }))
    await win.waitForTimeout(170)
  }
  const drift = Math.max(...centres.map(([x, y]) => Math.hypot(x - centres[0][0], y - centres[0][1])))
  check(drift < 0.5, `the playing record spins in place (centre drifted ${drift.toFixed(2)}px)`)
  await win.screenshot({ path: join(shots, '2-library.png') })

  await app.close()
  ;({ app, win } = await launch())
  await win.getByRole('heading', { name: 'Your library' }).waitFor()
  check(fake.loginAttempts === 2, 'after a restart the app is still logged in (no new login)')

  await win.getByRole('button', { name: 'Log out' }).click()
  await win.getByRole('button', { name: 'Log in' }).waitFor()
  check(true, 'log out returns to the login screen')
  await app.close()
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
} catch (e) {
  failed = true
  console.error(e.message)
} finally {
  server.close()
}
process.exit(failed ? 1 : 0)
