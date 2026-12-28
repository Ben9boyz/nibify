// Shots of nibify's own parts (window.html), and what they cost with nothing happening but the music playing.
// node dev/sleeve-harness/window.cjs <out folder> [port]   (vite.config.mjs says how to serve it)
const { chromium } = require('playwright');
const [, , out = '.', port = 5198] = process.argv;
(async () => {
  const b = await chromium.launch();
  const run = async (name, fn, { light = false, vp = { width: 1600, height: 950 } } = {}) => {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', (e) => console.log('ERROR', name, String(e)));
    await p.goto(`http://localhost:${port}/window.html${light ? '?light' : ''}`);
    await p.waitForFunction(() => window.nib);
    await p.evaluate(() => { nib.play(0, 2); nib.spotify.playTo(42000); });
    await p.waitForTimeout(900);
    await fn(p);
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/${name}.png` });
    await p.close();
  };
  await Promise.all([
    run('window', async () => {}),
    run('window-light', async () => {}, { light: true }),
    run('full', (p) => p.evaluate(() => nib.openFullScreen())),
    run('full-light', (p) => p.evaluate(() => nib.openFullScreen()), { light: true }),
    run('settings', (p) => p.click('#nibify-settings button >> nth=-1')),
    run('queue', (p) => p.getByRole('button', { name: 'Open queue' }).click()),
    run('list', (p) => p.click('.acc-card >> nth=5')),
  ]);
  // the cost of standing still, on a computer four times slower
  for (const what of ['window', 'full screen']) {
    const p = await b.newPage({ viewport: { width: 1600, height: 950 } });
    await p.goto(`http://localhost:${port}/window.html`);
    await p.waitForFunction(() => window.nib);
    await p.evaluate((w) => { nib.play(0, 2); if (w !== 'window') nib.openFullScreen(); }, what);
    await p.waitForTimeout(2000);
    const c = await p.context().newCDPSession(p);
    await c.send('Performance.enable');
    await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const read = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const a = await read();
    await p.waitForTimeout(6000);
    const z = await read();
    const per = (k) => (((z[k] - a[k]) * 1000) / 6).toFixed(1);
    console.log(`${what} playing: busy ${per('TaskDuration')} ms a second (script ${per('ScriptDuration')}, style ${per('RecalcStyleDuration')}, layout ${per('LayoutDuration')})`);
    await p.close();
  }
  await b.close();
})();
