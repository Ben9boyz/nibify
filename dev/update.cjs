// "Update nibify", with the built files (node build.mjs --release first) in the bare stand-in for Spotify and GitHub answered by
// release/: a newer one is fetched, one press has it run in the installed one's place, and where Spotify lets no such code run,
// or it's broken, the installed one does.
//   NODE_PATH=$(npm root -g) node dev/update.cjs
const { chromium } = require('playwright');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { page: html, standIn } = require('./standIn.cjs');

const at = (...p) => join(__dirname, '..', ...p);
const old = JSON.parse(readFileSync(at('release/release.json'), 'utf8'));
const NEW = 'fffffff, 2099-01-01';
const SHA = 'f'.repeat(40);

/** what GitHub has: this one's files, by another name */
function released(broken) {
  const files = Object.fromEntries(Object.keys(old.files).map((n) => [n, readFileSync(at('release', n), 'utf8').replaceAll(old.build, NEW)]));
  files['user.css'] += '\n:root{--newer:1}';
  files['nibify.js'] += `\nself.runsNew=(self.runsNew||0)+1;`;
  if (broken) files['nibify.js'] = 'this is no code (';
  const sums = Object.fromEntries(Object.entries(files).map(([n, t]) => [n, createHash('sha256').update(t).digest('hex')]));
  return { ...files, 'release.json': JSON.stringify({ version: old.version, build: NEW, at: old.at + 1000, files: sums }) };
}
const commits = [[SHA, `Built ${NEW}`], [NEW, 'Something new'], [old.build, 'As installed']].map(([sha, message]) => ({ sha: sha.split(',')[0].padEnd(40, '0'), commit: { message, committer: { date: '2099-01-01T00:00:00Z' } } }));

async function run(browser, { name, csp, broken, runsNew }) {
  const context = await browser.newContext({ viewport: { width: 1548, height: 1045 } });
  const tab = await context.newPage();
  const files = released(broken);
  await context.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.host === 'api.github.com') return r.fulfill({ json: commits, headers: { 'access-control-allow-origin': '*' } });
    if (url.host === 'raw.githubusercontent.com') return r.fulfill({ body: files[url.pathname.split('/').at(-1)], headers: { 'access-control-allow-origin': '*' } });
    if (url.pathname.startsWith('/extensions/')) return r.fulfill({ body: readFileSync(at('dist/Extensions', url.pathname.split('/').at(-1)), 'utf8'), contentType: 'text/javascript; charset=utf-8' });
    if (url.pathname === '/view.js') return r.fulfill({ body: readFileSync(at('dist/CustomApps/accueil/index.js'), 'utf8'), contentType: 'text/javascript; charset=utf-8' });
    if (url.pathname === '/user.css') return r.fulfill({ body: readFileSync(at('dist/Themes/Nibify/user.css'), 'utf8'), contentType: 'text/css; charset=utf-8' });
    if (url.pathname !== '/') return r.fulfill({ status: 404, body: '' });
    const head = '<link rel="stylesheet" class="userCSS" href="user.css"><script defer src="extensions/nibify.js"></script><script defer src="extensions/accueil-core.js"></script><script defer src="view.js"></script>';
    return r.fulfill({ body: html(head), contentType: 'text/html; charset=utf-8', headers: csp ? { 'content-security-policy': "script-src 'self'" } : {} });
  });
  await context.addInitScript({ content: `{ const was = { ...localStorage }; (${standIn})(['nibify', false]); for (const [k, v] of Object.entries(was)) localStorage.setItem(k, v); }` });
  if (process.env.SAY) tab.on('pageerror', (e) => console.log(name, e.message)), tab.on('console', (m) => console.log(name, m.text().slice(0, 300)));
  const button = tab.locator('button.update');
  await tab.goto('https://xpui.app.spotify.com/');
  await button.waitFor({ timeout: 25_000 }).catch(async (e) => {
    throw new Error(`${name}: no button; ${await tab.evaluate(() => JSON.stringify([self.nibifyRan, document.body.className, localStorage.getItem('nibify:new')]))}`, { cause: e });
  });
  const before = await tab.evaluate(() => [self.nibifyRan.by, self.runsNew ?? 0]);
  await Promise.all([tab.waitForEvent('load'), button.click()]);
  await tab.waitForFunction(() => document.body.classList.contains('nibify'), null, { timeout: 8000 });
  await tab.waitForTimeout(500);
  const after = await tab.evaluate(() => ({
    ...self.nibifyRan,
    runs: self.runsNew ?? 0,
    css: getComputedStyle(document.documentElement).getPropertyValue('--newer'),
    sheets: document.querySelectorAll('.userCSS').length,
    gears: document.querySelectorAll('#nibify-settings').length,
    view: typeof self.nibifyAccueil,
    render: typeof render,
    said: document.querySelector('.nib-say')?.textContent,
  }));
  const ok = before[0] === 'installed' && !before[1] && after.gears === 1 && after.sheets === 1 && after.render === 'function' && (runsNew ? after.by === 'fetched' && after.runs === 1 && after.css.trim() === '1' && after.view === 'function' && after.said === `nibify is updated to ${old.version}.` : after.runs === 0);
  console.log(`update, ${name}: ${ok ? 'as it should' : `WRONG ${JSON.stringify([before, after])}`}`);
  await context.close();
  return ok;
}

(async () => {
  const browser = await chromium.launch();
  const all = await Promise.all([
    run(browser, { name: 'one press', runsNew: true }),
    run(browser, { name: 'no code but Spotify’s own', csp: true }),
    run(browser, { name: 'broken code', broken: true }),
  ].map((p) => p.catch((e) => (console.log('update: WRONG', e.message.slice(0, 300)), false))));
  await browser.close();
  process.exit(all.every(Boolean) ? 0 : 1);
})();
