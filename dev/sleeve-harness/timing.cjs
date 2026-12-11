const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
  await p.evaluate(() => window.turn()); await p.waitForTimeout(1600);
  const r = await p.evaluate(async () => {
    const t0 = performance.now(); window.back(); const log = [];
    let flipSeen = false;
    while (performance.now() - t0 < 3000) {
      const f = document.querySelector('.nib-flip'); const u = document.querySelector('.nib-home-under');
      if (f && !flipSeen) { flipSeen = true; }
      log.push([Math.round(performance.now() - t0), !!f, u ? u.className : 'none']);
      await new Promise((r) => requestAnimationFrame(r));
    }
    const firstNoFlip = log.find((l) => !l[1]); const noUnder = log.find((l) => l[2] === 'none');
    return { flipGoneAt: firstNoFlip && firstNoFlip[0], copyGoneAt: noUnder && noUnder[0] };
  });
  console.log(r); await b.close();
})();
