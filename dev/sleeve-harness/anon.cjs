const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
  await p.evaluate(() => window.anonPage()); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'anon.png' });
  console.log(errs); await b.close();
})();
