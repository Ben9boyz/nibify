// The built nibify.js (node build.mjs first) started in a bare stand-in for Spotify, once for each player setting an earlier version may have left (all are the Nibify player now): fails when a
// part couldn't start, when something nibify adds isn't there, or on any error; says what starting cost.
//   NODE_PATH=$(npm root -g) node dev/start.cjs
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { page, standIn } = require('./standIn.cjs');

const dist = join(__dirname, '../dist');
const js = readFileSync(join(dist, 'Extensions/nibify.js'), 'utf8');
const css = readFileSync(join(dist, 'Themes/Nibify/user.css'), 'utf8');
const PAGE = page(`<style>${css}</style>`);

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = false;
  for (const player of ['nibify', 'original', 'modified', 'nibify, first start']) {
    const tab = await browser.newPage({ viewport: { width: 1873, height: 1089 } });
    const said = [];
    tab.on('pageerror', (e) => said.push(e.message.slice(0, 300)));
    tab.on('console', (m) => m.type() === 'error' && said.push(m.text().slice(0, 300)));
    await tab.route('https://xpui.app.spotify.com/**', (r) => r.fulfill({ body: PAGE, contentType: 'text/html' }));
    await tab.goto('https://xpui.app.spotify.com/');
    await tab.evaluate(standIn, [player.split(',')[0], player.includes('first')]);
    const cdp = await tab.context().newCDPSession(tab);
    await cdp.send('Performance.enable');
    const cost = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value * 1000;
    const before = await cost();
    await tab.addScriptTag({ content: js });
    await tab.waitForTimeout(3000);
    const ms = (await cost()) - before;
    const there = await tab.evaluate(() => ({
      nibify: document.body.classList.contains('nibify'),
      room: !!document.documentElement.dataset.light,
      settings: !!document.querySelector('[id^="nibify"][id*="settings"], .nib-top-settings, [aria-label="Tune the room"], [title*="Tune the room"]'),
      player: document.body.classList.contains('nib-modified') && !document.querySelector('#nibify-sidebar *'),
    }));
    // the live background, as the card really draws it: a shader that comes to one flat colour is no error anywhere (a part of it
    // divided by nothing, and the whole Nibify look stood still for days)
    await tab.waitForFunction(() => document.querySelector('.nib-dance[data-live] canvas'), null, { timeout: 8000 }).catch(() => {});
    await tab.addStyleTag({ content: '.Root__top-container > :not(.nib-dance), body > :not(.Root__top-container) { opacity: 0 !important }' });
    const shot = (await tab.screenshot({ type: 'jpeg', scale: 'css' })).toString('base64');
    there.live = await tab.evaluate(async (b64) => {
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
    await tab.close();
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
