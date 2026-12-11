const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
  await p.evaluate(() => window.turn());
  const t0 = Date.now();
  for (const at of [150, 400, 700, 860, 920, 980, 1100, 1300]) {
    await p.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
    await p.screenshot({ path: `t-${at}.png` });
  }
  await b.close();
})();
