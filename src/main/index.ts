// nibify's main process: one window, the niben session (niben.ts) and the bridge the window calls through.
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, clipboard, components, ipcMain, net, protocol, safeStorage, shell } from 'electron'
import { REPEAT_MODES, type QueueItem, type RepeatMode, type Result } from '@shared/types'
import { NibenClient } from './niben'
import { fileStore } from './vault'
import { coverUrl, fetchCover } from './cover'

const NIBEN_URL = (process.env.NIBEN_URL || 'https://niben.no').replace(/\/+$/, '')
const RENDERER_DIR = join(__dirname, '../renderer')
// (tests only: where cover images are asked for instead of Spotify's image host)
const COVER_ORIGIN = process.env.NIBIFY_COVER_ORIGIN || undefined
// (tests run each launch in a throw-away profile)
if (process.env.NIBIFY_USER_DATA) app.setPath('userData', process.env.NIBIFY_USER_DATA)

// Built pages are served from app://nibify/ rather than file://, so the window is a secure origin with
// its own storage (Spotify's player wants that).
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

let client: NibenClient

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 420,
    minHeight: 480,
    title: 'nibify',
    backgroundColor: '#292420',
    show: false,
    // on a Mac the window's own top bar is nibify's: the traffic lights sit in it
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 16, y: 22 } } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      autoplayPolicy: 'no-user-gesture-required',
      // a music player keeps working when its window is hidden: the queue hands over its next song on time
      backgroundThrottling: false,
    },
  })
  win.once('ready-to-show', () => win.show())
  // links (e.g. "Connect Spotify on niben.no") open in the browser; the window itself never navigates away
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())

  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadURL('app://nibify/index.html')
  return win
}

const SPOTIFY_ID = /^[A-Za-z0-9]{10,40}$/
const PLAYABLE_URI = /^spotify:(album|playlist|track):[A-Za-z0-9]{10,40}$/
const TRACK_URI = /^spotify:track:[A-Za-z0-9]{10,40}$/
const ALBUM_URI = /^spotify:album:[A-Za-z0-9]{10,40}$/
const MIX_URI = /^spotify:playlist:[A-Za-z0-9]{10,40}$/
const SONG_LINK = /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{10,40}$/
const DEVICE_ID = /^[A-Za-z0-9]{20,64}$/
const isQueueItem = (v: unknown): v is QueueItem => {
  const i = v as Partial<QueueItem> | null
  return !!i && isStr(i.uri) && TRACK_URI.test(i.uri) && isStr(i.name) && isStr(i.artist) && typeof i.ms === 'number' && (i.image === null || isStr(i.image, 1000)) && (i.albumUri === null || isStr(i.albumUri))
}
const badRequest = (error: string): Result<never> => ({ ok: false, error, code: 'bad_request' })
const isStr = (v: unknown, max = 500): v is string => typeof v === 'string' && v.length <= max

function bridge(): void {
  ipcMain.handle('nibify:account', () => client.account())
  ipcMain.handle('nibify:login', (_e, username: unknown, password: unknown) =>
    isStr(username, 200) && isStr(password, 200) ? client.login(username, password) : badRequest('Type a username and password.'),
  )
  ipcMain.handle('nibify:logout', () => client.logout())
  ipcMain.handle('nibify:library', () => client.library())
  ipcMain.handle('nibify:spotifyToken', () => client.spotifyToken())
  ipcMain.handle('nibify:tracks', (_e, source: unknown, id: unknown) =>
    (source === 'album' || source === 'playlist') && isStr(id, 64) && SPOTIFY_ID.test(id) ? client.tracks(source, id) : badRequest("That can't be opened."),
  )
  const mixName = (v: unknown): v is string => isStr(v, 100) && v.trim() !== ''
  const isMix = (v: unknown): v is string => isStr(v) && MIX_URI.test(v)
  const isTrack = (v: unknown): v is string => isStr(v) && TRACK_URI.test(v)
  const NOT_A_MIX = "That isn't one of your mixes."
  const place = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 10_000
  ipcMain.handle('nibify:createMix', (_e, name: unknown) => (mixName(name) ? client.createMix(name.trim()) : badRequest('Give the mix a name.')))
  ipcMain.handle('nibify:renameMix', (_e, uri: unknown, name: unknown) =>
    !isMix(uri) ? badRequest(NOT_A_MIX) : mixName(name) ? client.renameMix(uri, name.trim()) : badRequest('Give the mix a name.'),
  )
  ipcMain.handle('nibify:addToMix', (_e, uri: unknown, track: unknown) =>
    !isMix(uri) ? badRequest(NOT_A_MIX) : isTrack(track) ? client.addToMix(uri, track) : badRequest("That song can't go on a mix."),
  )
  ipcMain.handle('nibify:removeFromMix', (_e, uri: unknown, track: unknown) =>
    !isMix(uri) ? badRequest(NOT_A_MIX) : isTrack(track) ? client.removeFromMix(uri, track) : badRequest("That song can't be taken out."),
  )
  ipcMain.handle('nibify:moveInMix', (_e, uri: unknown, from: unknown, to: unknown) =>
    !isMix(uri) ? badRequest(NOT_A_MIX) : place(from) && place(to) ? client.moveInMix(uri, from, to) : badRequest("That song can't be moved there."),
  )
  ipcMain.handle('nibify:play', (_e, uri: unknown, deviceId: unknown, trackUri: unknown) =>
    isStr(uri) && PLAYABLE_URI.test(uri) && isStr(deviceId) && DEVICE_ID.test(deviceId) && (trackUri === undefined || (isStr(trackUri) && TRACK_URI.test(trackUri)))
      ? client.play(uri, deviceId, trackUri)
      : badRequest("That record can't be played."),
  )
  ipcMain.handle('nibify:setShuffle', (_e, on: unknown) => (typeof on === 'boolean' ? client.setShuffle(on) : badRequest('Shuffle is on or off.')))
  ipcMain.handle('nibify:setRepeat', (_e, mode: unknown) =>
    REPEAT_MODES.includes(mode as RepeatMode) ? client.setRepeat(mode as RepeatMode) : badRequest('Repeat is off, the whole record, or this song.'),
  )
  ipcMain.handle('nibify:setAlbumSaved', (_e, uri: unknown, saved: unknown) =>
    isStr(uri) && ALBUM_URI.test(uri) && typeof saved === 'boolean' ? client.setAlbumSaved(uri, saved) : badRequest("That album can't be saved."),
  )
  ipcMain.handle('nibify:search', (_e, query: unknown) => (isStr(query, 200) ? client.search(query) : badRequest('Search for something shorter.')))
  ipcMain.handle('nibify:copyText', (_e, text: unknown): Result<null> => {
    if (!isStr(text) || !SONG_LINK.test(text)) return badRequest("That can't be copied.")
    clipboard.writeText(text)
    return { ok: true, value: null }
  })
  ipcMain.handle('nibify:cover', (_e, url: unknown) => {
    const u = coverUrl(url)
    return u ? fetchCover(u, (input, init) => net.fetch(input, init), COVER_ORIGIN) : badRequest("That isn't a cover.")
  })
  ipcMain.handle('nibify:queueGet', () => client.queueGet())
  ipcMain.handle('nibify:queueSet', (_e, items: unknown) =>
    Array.isArray(items) && items.length <= 300 && items.every(isQueueItem) ? client.queueSet(items) : badRequest("The queue couldn't be saved."),
  )
  ipcMain.handle('nibify:queueSend', (_e, uri: unknown, after: unknown) =>
    isStr(uri) && TRACK_URI.test(uri) && isStr(after) && (after === '' || TRACK_URI.test(after)) ? client.queueSend(uri, after) : badRequest("That song can't be queued."),
  )
  ipcMain.handle('nibify:control', (_e, op: unknown, ms: unknown) =>
    (op === 'next' || op === 'previous') && ms === undefined
      ? client.control(op)
      : op === 'seek' && typeof ms === 'number' && Number.isFinite(ms) && ms >= 0
        ? client.control('seek', ms)
        : badRequest("That can't be done."),
  )
}

app.whenReady().then(async () => {
  // castlabs Electron: make sure the Widevine module is in place; Spotify's player needs it
  try {
    await components.whenReady()
  } catch (e) {
    console.error('Widevine:', e)
  }
  protocol.handle('app', (req) => {
    const path = decodeURIComponent(new URL(req.url).pathname)
    const file = join(RENDERER_DIR, path)
    if (!file.startsWith(RENDERER_DIR + sep)) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })
  const store = fileStore(app.getPath('userData'), {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    encrypt: (plain) => safeStorage.encryptString(plain),
    decrypt: (data) => safeStorage.decryptString(data),
  })
  client = new NibenClient({ base: NIBEN_URL, fetch: (i, init) => fetch(i, init), store })
  bridge()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
