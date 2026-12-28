// node dev/sleeve-harness/drop.cjs <out folder> (with the harness's vite running, vite.config.mjs): shots of the
// drop-down and nibify's sleeve, and how much work opening each costs, with the processor slowed four times.
const { chromium } = require('playwright');
const out = process.argv[2] || '.';
const port = process.argv[3] || 5198;
(async () => {
  const b = await chromium.launch();
  for (const [opens, card] of [['drop', 2], ['drop', 9], ['sleeve', 2], ['sleeve', 9]]) {
    const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
    p.on('pageerror', (e) => console.log('ERROR', String(e)));
    await p.goto(`http://localhost:${port}/drop.html?opens=${opens}&n=600`);
    await p.waitForTimeout(900);
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const was = await read();
    const gaps = await p.evaluate((i) => new Promise((done) => {
      const g = []; let t = performance.now(); const t0 = t;
      window.open(i);
      const f = (n) => { g.push(n - t); t = n; n - t0 > 1200 ? done(g) : requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }), card);
    const now = await read();
    const ms = (k) => Math.round((now[k] - was[k]) * 1000);
    console.log(opens, card === 9 ? 'playlist 600' : 'album 12', `layouts ${now.LayoutCount - was.LayoutCount} layout ${ms('LayoutDuration')}ms style ${ms('RecalcStyleDuration')}ms script ${ms('ScriptDuration')}ms task ${ms('TaskDuration')}ms worst frame ${Math.round(Math.max(...gaps))}ms frames>34ms ${gaps.filter((x) => x > 34).length}`);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${opens}-${card}.png` });
    await p.close();
  }
  await b.close();
})();
