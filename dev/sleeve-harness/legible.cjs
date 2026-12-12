const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
  await p.evaluate(() => window.__drive()); await p.waitForTimeout(800);
  await p.screenshot({ path: 'drive.png' });
  const t = await p.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 20; i++) document.querySelector('[role=grid]').appendChild(document.createElement('div')); return t0; });
  await p.waitForTimeout(300);
  await p.evaluate(() => history.back && null);
  await p.evaluate(() => window.__whatsNew()); await p.waitForTimeout(800);
  await p.screenshot({ path: 'whatsnew.png' });
  console.log(errs); await b.close();
})();
