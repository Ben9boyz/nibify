const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1000);
  await p.evaluate(() => window.__drive()); await p.waitForTimeout(600);
  await p.evaluate(() => window.__menu()); await p.waitForTimeout(300);
  await p.screenshot({ path: 'menu-light.png' });
  console.log(errs); await b.close();
})();
