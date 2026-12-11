const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'a-before.png' });
  const { real, copy } = await p.evaluate(() => window.go());
  const off = (a, b) => a.map((r, i) => [r[0] - b[i][0], r[1] - b[i][1]]).filter(([x, y]) => x || y).length;
  console.log('cards', real.length, copy.length, 'moved at go:', off(real, copy));
  await p.waitForTimeout(100);
  const after = await p.evaluate(() => window.swap());
  console.log('moved after swap:', off(real, after), after.slice(0,3), real.slice(0,3));
  await p.waitForTimeout(900);
  await p.screenshot({ path: 'b-after.png' });
  console.log(errs);
  await b.close();
})();
