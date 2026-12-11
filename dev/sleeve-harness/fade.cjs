const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const outside of [false, true]) {
    const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
    await p.goto('http://localhost:5198/'); await p.waitForTimeout(1200);
    const out = await p.evaluate(async (outside) => {
      if (outside) { // the 2D page straight in the main view, no main-view-container round it
        const mv = document.querySelector('.Root__main-view'); const page = document.querySelector('.acc-page');
        const sc = document.createElement('div'); sc.style.cssText = 'height:100%;overflow:auto'; sc.appendChild(page);
        mv.innerHTML = ''; mv.appendChild(sc);
      }
      window.go();
      const u = document.querySelector('.nib-home-under');
      const samples = [];
      const t0 = performance.now();
      const at = () => samples.push([Math.round(performance.now() - t0), getComputedStyle(u).filter.replace(/\s+/g, ' ')]);
      for (let i = 0; i < 8; i++) { at(); await new Promise((r) => setTimeout(r, 50)); }
      // Spotify's page comes in, 400 ms after the click
      const mv = document.querySelector('.Root__main-view');
      const real = [...mv.children].find((c) => !c.classList.contains('nib-home-under') && !c.classList.contains('nib-sleeve-x'));
      real.innerHTML = '<div class="main-view-container__scroll-node"><section data-testid="album-page"><h1>Album</h1></section></div>';
      samples.push(['swap']);
      for (let i = 0; i < 16; i++) { at(); await new Promise((r) => setTimeout(r, 50)); }
      return samples;
    }, outside);
    console.log(outside ? 'OUTSIDE' : 'INSIDE', JSON.stringify(out));
  }
  await b.close();
})();
