const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
  await p.evaluate(() => window.turn()); await p.waitForTimeout(1600);
  await p.evaluate(() => window.back()); const t0 = Date.now();
  for (const at of [80, 250, 420, 600, 800, 1100]) { await p.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await p.screenshot({ path: `e-${at}.png` }); }
  await b.close();
})();
