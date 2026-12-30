// The built nibify.js (node build.mjs first) started in a bare stand-in for Spotify, once for each player setting an earlier version may have left (all are the Nibify player now): fails when a
// part couldn't start, when something nibify adds isn't there, or on any error; says what starting cost.
//   NODE_PATH=$(npm root -g) node dev/start.cjs
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const dist = join(__dirname, '../dist');
const js = readFileSync(join(dist, 'Extensions/nibify.js'), 'utf8');
const css = readFileSync(join(dist, 'Themes/Nibify/user.css'), 'utf8');
const PAGE = `<!doctype html><style>${css}</style><body><div class="Root__top-container" style="display:grid;grid-template:64px 1fr 80px/300px 1fr 300px;height:100vh">
  <div class="Root__globalNav" style="grid-column:1/-1"><button data-testid="user-widget-link">Me</button></div>
  <div class="Root__nav-bar"><div id="Desktop_LeftSidebar_Id"></div></div>
  <div class="Root__main-view"><div class="main-view-container"><div class="main-view-container__scroll-node"><main>${'<div class="row"><span>Song</span><a href="#">Artist</a></div>'.repeat(600)}</main></div></div></div>
  <div class="Root__right-sidebar"><aside aria-label="Now playing view"></aside></div>
  <div class="Root__now-playing-bar" style="grid-column:1/-1"><footer class="main-nowPlayingBar-container"><div class="main-nowPlayingBar-left"></div><div class="main-nowPlayingBar-center"></div><div class="main-nowPlayingBar-extraControls"><button data-testid="lyrics-button"></button></div></footer></div></div>`;

/** in the page: as much of Spicetify as starting asks for, anything else answers to nothing */
function standIn([player, first]) {
  localStorage.clear();
  localStorage.setItem('nibify:settings', JSON.stringify({ player, liveBy: { album: true } }));
  // (half red, half blue: for the live background, below)
  const art = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = art.getContext('2d');
  for (const [i, c] of ['#c02020', '#2030c0'].entries()) (ctx.fillStyle = c), ctx.fillRect(i * 32, 0, 32, 64);
  const cover = art.toDataURL();
  // (the setup, on the first start only, paints a picture of every theme)
  if (!first) localStorage.setItem('nibify:setup', '1');
  const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : any()), apply: () => undefined });
  const item = { uri: 'spotify:track:1', name: 'Song', artists: [{ name: 'Band', uri: 'spotify:artist:b' }], album: { name: 'Record', uri: 'spotify:album:r' }, duration: { milliseconds: 200000 }, metadata: { image_url: cover, image_large_url: cover, image_xlarge_url: cover } };
  window.Spicetify = {
    Player: { data: { item, context: { uri: 'spotify:album:r' } }, isPlaying: () => true, getProgress: () => 1, getShuffle: () => false, getRepeat: () => 0, getVolume: () => 0.5, getMute: () => false, addEventListener() {}, removeEventListener() {}, origin: any() },
    Platform: { History: { location: { pathname: '/album/x', search: '' }, push() {}, replace() {}, listen: () => () => {}, goBack() {} } },
    React: any(), ReactDOM: any(), LocalStorage: { get: () => null, set() {} }, showNotification() {}, CosmosAsync: { get: async () => ({}) }, Topbar: any(), ContextMenu: any(), URI: any(), SVGIcons: {}, Keyboard: any(), Mousetrap: any(),
  };
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = false;
  for (const player of ['nibify', 'original', 'modified', 'nibify, first start']) {
    const page = await browser.newPage({ viewport: { width: 1873, height: 1089 } });
    const said = [];
    page.on('pageerror', (e) => said.push(e.message.slice(0, 300)));
    page.on('console', (m) => m.type() === 'error' && said.push(m.text().slice(0, 300)));
    await page.route('https://xpui.app.spotify.com/**', (r) => r.fulfill({ body: PAGE, contentType: 'text/html' }));
    await page.goto('https://xpui.app.spotify.com/');
    await page.evaluate(standIn, [player.split(',')[0], player.includes('first')]);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const cost = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value * 1000;
    const before = await cost();
    await page.addScriptTag({ content: js });
    await page.waitForTimeout(3000);
    const ms = (await cost()) - before;
    const there = await page.evaluate(() => ({
      nibify: document.body.classList.contains('nibify'),
      room: !!document.documentElement.dataset.light,
      settings: !!document.querySelector('[id^="nibify"][id*="settings"], .nib-top-settings, [aria-label="Tune the room"], [title*="Tune the room"]'),
      player: document.body.classList.contains('nib-modified') && !document.querySelector('#nibify-sidebar *'),
    }));
    // the live background, as the card really draws it: a shader that comes to one flat colour is no error anywhere (a part of it
    // divided by nothing, and the whole Nibify look stood still for days)
    await page.waitForFunction(() => document.querySelector('.nib-dance[data-live] canvas'), null, { timeout: 8000 }).catch(() => {});
    await page.addStyleTag({ content: '.Root__top-container > :not(.nib-dance), body > :not(.Root__top-container) { opacity: 0 !important }' });
    const shot = (await page.screenshot({ type: 'jpeg', scale: 'css' })).toString('base64');
    there.live = await page.evaluate(async (b64) => {
      if (!document.querySelector('.nib-dance[data-live] canvas')) return false;
      const img = Object.assign(new Image(), { src: `data:image/jpeg;base64,${b64}` });
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: 16, height: 9 }).getContext('2d');
      c.drawImage(img, 0, 0, 16, 9);
      const px = c.getImageData(0, 0, 16, 9).data;
      const red = Array.from({ length: 144 }, (_, i) => px[i * 4] - px[i * 4 + 2]);
      return Math.max(...red) - Math.min(...red) > 24;
    }, shot);
    const missing = ['nibify', 'room', 'settings', 'player', 'live'].filter((k) => !there[k]);
    if (missing.length || said.length) bad = true;
    console.log(`${player}: ${Math.round(ms)} ms of work${missing.length ? `, MISSING ${missing.join(', ')}` : ', all there'}${said.length ? `, ERRORS\n  ${said.join('\n  ')}` : ''}`);
    await page.close();
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
