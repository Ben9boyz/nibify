// Going home from any card at any scroll, printing the real 2D view's scroll and first card before and after:
//   node dev/sleeve-harness/top.cjs <start scroll> <card> <restore: none | n | late:n>   (e.g. 0 1 none: the first row)
const { chromium } = require('playwright');
const [,, startScroll = '0', cardIx = '1', restore = 'none'] = process.argv;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
  const state = () => p.evaluate(() => {
    const sc = document.querySelector('.main-view-container:not(.nib-home-copy) .main-view-container__scroll-node');
    const c = [...document.querySelectorAll('.acc-card[data-uri]')].filter(x=>!x.closest('.nib-home-under'))[0];
    const cp = document.querySelector('.nib-home-copy');
    return { scroll: sc?.scrollTop, card0: c ? Math.round(c.getBoundingClientRect().top) : null, copyT: cp?.style.translate, under: document.querySelector('.nib-home-under')?.className };
  });
  await p.evaluate(([s]) => { document.querySelector('.main-view-container__scroll-node').scrollTop = +s; }, [startScroll]);
  await p.waitForTimeout(200);
  console.log('before', JSON.stringify(await state()));
  await p.evaluate(([i]) => {
    const cover = document.querySelectorAll('.acc-card .acc-cover')[+i];
    window.__turn(+i, cover);
  }, [cardIx]).catch(e=>console.log(e.message));
  await p.waitForTimeout(1500);
  console.log('open', JSON.stringify(await state()));
  await p.evaluate(([r]) => window.__back(r), [restore]);
  for (const t of [100, 400, 800, 1500, 2500, 4500]) { await p.waitForTimeout(t === 100 ? 100 : 300); console.log('back', t, JSON.stringify(await state())); }
  await p.waitForTimeout(1500); console.log('end', JSON.stringify(await state()));
  await p.screenshot({ path: `end-${startScroll}-${cardIx}-${restore}.png` });
  console.log(errs); await b.close();
})();
