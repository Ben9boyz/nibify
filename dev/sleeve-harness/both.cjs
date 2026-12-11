const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
  const shoot = async (name, times, act) => {
    await p.evaluate(act); const t0 = Date.now();
    for (const at of times) { await p.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await p.screenshot({ path: `${name}-${at}.png` });
      const o = await p.evaluate(() => { const u = document.querySelector('.nib-home-under'); return u ? [u.className, getComputedStyle(u, '::after').opacity, getComputedStyle(u).opacity] : 'none'; }); console.log(name, at, JSON.stringify(o)); }
  };
  await shoot('o', [100, 300, 500, 700, 900, 1300], () => window.turn());
  await shoot('x', [50, 200, 400, 600, 900, 1300, 1800, 2400], () => window.back());
  console.log(errs); await b.close();
})();
