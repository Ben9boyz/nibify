import fonts from '../../src/theme/fonts.css?inline';
import compact from '../../vendor/spicetify-compact/spicetify/Themes/Compact/user.css?inline';
import theme from '../../src/theme/nibify.css?inline';
import { startSleeve } from '../../src/lib/sleeve';
import { flyTo, startFlightsHome } from '../../src/lib/fly';
import { createFakeSpotify } from '../../src/spotify/fake';

for (const css of [fonts, compact, theme]) { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }
document.body.classList.add('nibify');
const cover = (i: number) => { const c = document.createElement('canvas'); c.width = c.height = 120; const g = c.getContext('2d')!; g.fillStyle = `hsl(${i * 37 % 360} 55% 45%)`; g.fillRect(0, 0, 120, 120); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.fillText(String(i), 20, 70); return c.toDataURL(); };
const cards = Array.from({ length: 60 }, (_, i) => `<div class="acc-card" data-uri="spotify:album:a${i}" style="--nib-tilt:${(i % 5) - 2}deg"><div class="acc-cover"><img loading="lazy" src="${cover(i)}"></div><div class="acc-name">Album ${i}</div></div>`).join('');
document.body.innerHTML = `
<div class="harness" style="display:grid;grid-template-columns:minmax(0,1fr) 300px;height:100vh">
 <div class="Root__main-view" style="position:relative;overflow:hidden">
  <div class="main-view-container" style="height:100%">
   <div class="main-view-container__scroll-node" style="height:100%;overflow-y:auto">
    <div class="acc-page" style="padding:64px 24px">
      <div class="acc-head" style="position:sticky;top:0;background:#333;color:#fff;padding:12px;z-index:2">My library · sticky header</div>
      <div class="acc-grid" style="display:grid;grid-template-columns:repeat(6,1fr);gap:20px">${cards}</div>
    </div>
   </div>
  </div>
 </div>
 <div style="background:#222"></div>
</div>`;
const sc = document.querySelector<HTMLElement>('.main-view-container__scroll-node')!;
sc.scrollTop = 700;
const spotify = createFakeSpotify({ start: '/accueil' });
startSleeve(spotify);
startFlightsHome(spotify);
const gridHtml = document.querySelector('.main-view-container')!.innerHTML;
(window as any).go = () => {
  const real = [...document.querySelectorAll('.acc-card')].slice(0, 60).map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
  spotify.navigate('/album/a3');
  const copy = [...document.querySelectorAll('.nib-home-under .acc-card')].map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
  return { real, copy };
};
(window as any).swap = async () => {
  document.querySelector('.main-view-container:not(.nib-home-copy)')!.innerHTML = '<div class="main-view-container__scroll-node"><section data-testid="album-page" style="padding:40px;color:#fff;height:2000px"><h1>Album page</h1></section></div>';
  // (as the browser does before it draws: the pending reactions run first)
  await new Promise((r) => requestAnimationFrame(r));
  return [...document.querySelectorAll('.nib-home-under .acc-card')].map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
};

(window as any).turn = () => {
  const cover = document.querySelectorAll<HTMLElement>('.acc-card .acc-cover')[8]!;
  void flyTo(spotify, 'spotify:album:a8', cover);
  // Spotify's page arrives 500 ms later
  setTimeout(() => {
    document.querySelector('.main-view-container:not(.nib-home-copy)')!.innerHTML = '<div class="main-view-container__scroll-node"><section data-testid="album-page" style="padding:40px;color:#fff"><h1>Album page</h1></section></div>';
  }, 500);
};

(window as any).back = () => {
  const real = () => document.querySelector('.main-view-container:not(.nib-home-copy)')!;
  real().innerHTML = '<p style="color:#fff;padding:40px">Loading…</p>';
  spotify.navigate('/accueil');
  // compact draws its 2D view again 350 ms later, at the top first, then its scroll is put back
  setTimeout(() => { real().innerHTML = gridHtml; real().querySelector<HTMLElement>('.main-view-container__scroll-node')!.scrollTop = 62; }, 350);
};

(window as any).listPage = () => {
  spotify.navigate('/playlist/p');
  const mv = document.querySelector('.Root__main-view')!;
  const rows = Array.from({ length: 40 }, (_, i) => `<div style="height:56px;display:flex;align-items:center;gap:16px;padding:0 24px;color:#fff"><span>${i + 1}</span><span>Song ${i + 1}</span></div>`).join('');
  mv.insertAdjacentHTML('afterbegin', `<header class="Root__top-bar" style="position:absolute;top:0;left:0;right:0;height:64px;z-index:2"><div class="main-topBar-container" style="position:relative;height:64px"><div class="main-topBar-background" style="position:absolute;inset:0;background-color:rgb(80,120,40);opacity:1"></div><div class="main-topBar-topbarContent" style="position:relative;display:flex;align-items:center;gap:12px;height:64px;padding:0 20px"><span class="main-playButton-PlayButton" style="width:40px;height:40px;border-radius:50%;background:#1ed760;display:grid;place-items:center;color:#000">▶</span><span style="color:var(--text-base);font-weight:700;font-size:22px">Lover Boy</span></div></div></header>`);
  document.querySelector('.main-view-container:not(.nib-home-copy)')!.innerHTML = `<div class="main-view-container__scroll-node" style="height:100%;overflow:auto"><section data-testid="playlist-page"><div style="height:300px;padding:40px;color:#fff"><h1>Lover Boy</h1></div><div class="main-trackList-trackListHeader main-trackList-trackListHeaderStuck" style="position:sticky;top:64px;z-index:1;background:#bbb"><div class="main-trackList-trackListHeaderRow" style="height:36px;display:flex;align-items:center;gap:16px;padding:0 24px;color:#ddd">#  Title  Album  Date added</div></div>${rows}</section></div>`;
  document.querySelector<HTMLElement>('.main-view-container:not(.nib-home-copy) .main-view-container__scroll-node')!.scrollTop = 500;
};

(window as any).anonPage = () => {
  spotify.navigate('/playlist/p');
  const mv = document.querySelector('.Root__main-view')!;
  const rows = Array.from({ length: 40 }, (_, i) => `<div role="row" style="height:56px;display:flex;align-items:center;gap:16px;padding:0 24px;color:#fff"><span>${i + 1}</span><span>Song ${i + 1}</span></div>`).join('');
  // (names as a newer Spotify might have them: hashed, nothing a theme knows)
  mv.insertAdjacentHTML('beforeend', `<header class="xQ8rB" style="position:absolute;top:0;left:0;right:0;height:64px;z-index:2"><div class="aB3cd" style="position:absolute;inset:0;background-color:rgb(80,120,40);opacity:1"></div><div class="zz91" style="position:relative;display:flex;align-items:center;justify-content:space-between;height:64px;padding:0 20px"><span style="color:var(--text-base);font-weight:700;font-size:22px">Lover Boy</span><button style="width:48px;height:48px;border-radius:50%;background:#1ed760;border:0;color:#000">▶</button></div></header>`);
  document.querySelector('.main-view-container:not(.nib-home-copy)')!.innerHTML = `<div class="main-view-container__scroll-node" style="height:100%;overflow:auto"><section data-testid="playlist-page"><div style="height:300px;padding:40px;color:#fff"><h1>Lover Boy</h1></div><div role="grid"><div class="kk22" role="presentation" style="position:sticky;top:64px;z-index:1;background:rgb(60,90,110)"><div role="row" aria-rowindex="1" style="height:36px;display:flex;align-items:center;gap:40px;padding:0 24px;color:#ddd;background:rgb(60,90,110)"><div role="columnheader">#</div><div role="columnheader">Title</div><div role="columnheader">Album</div></div></div>${rows}</div></section></div>`;
  document.querySelector<HTMLElement>('.main-view-container:not(.nib-home-copy) .main-view-container__scroll-node')!.scrollTop = 500;
};

// Any card, any scroll: `__turn(i)` opens card i (Spotify's page arrives 500 ms later); `__back(restore)` goes home,
// compact drawing its 2D view again at the top 350 ms later, its scroll then put back as `restore` says: 'none' (left
// at the top), a number (put there at once), or 'late:<n>' (put at n another 300 ms later, as Spotify may).
(window as any).__turn = (i: number) => {
  const cover = document.querySelectorAll<HTMLElement>('.acc-card .acc-cover')[i]!;
  void flyTo(spotify, `spotify:album:a${i}`, cover);
  setTimeout(() => (window as any).__albumPage(), 500);
};
(window as any).__back = (restore: string) => {
  const real = () => document.querySelector('.main-view-container:not(.nib-home-copy)')!;
  real().innerHTML = '<p style="color:#fff;padding:40px">Loading…</p>';
  spotify.navigate('/accueil');
  setTimeout(() => {
    real().innerHTML = gridHtml;
    const sc = () => real().querySelector<HTMLElement>('.main-view-container__scroll-node')!;
    if (/^\d+$/.test(restore)) sc().scrollTop = +restore;
    const late = restore.match(/^late:(\d+)$/);
    if (late) setTimeout(() => (sc().scrollTop = +late[1]!), 300);
  }, 350);
};

// Back through the sleeve's ✕, as you would: Spotify hears of it first, then draws its 2D view again (blank, then
// the grid 350 ms later at the top, its scroll put back as `restore` says, as for `__back`).
(window as any).__close = (restore = 'none') => {
  document.querySelector<HTMLElement>('.nib-sleeve-x')!.click();
  const real = () => document.querySelector('.main-view-container:not(.nib-home-copy)')!;
  requestAnimationFrame(() => (real().innerHTML = '<p style="color:#fff;padding:40px">Loading…</p>'));
  setTimeout(() => {
    real().innerHTML = gridHtml;
    if (/^\d+$/.test(restore)) real().querySelector<HTMLElement>('.main-view-container__scroll-node')!.scrollTop = +restore;
  }, 350);
};
// a fuller album page for `__turn`, so there's something to see on the record's back going home
(window as any).__albumPage = () => {
  const rows = Array.from({ length: 30 }, (_, i) => `<div data-testid="tracklist-row" style="height:48px;display:flex;align-items:center;gap:16px;padding:0 24px;color:#fff"><span>${i + 1}</span><span>Song ${i + 1}</span></div>`).join('');
  document.querySelector('.main-view-container:not(.nib-home-copy)')!.innerHTML = `<div class="main-view-container__scroll-node" style="height:100%;overflow:auto"><section data-testid="album-page"><div class="main-entityHeader-container" style="display:flex;gap:24px;align-items:end;padding:40px;color:#fff"><img data-testid="album-image" src="${cover(5)}" style="width:200px;height:200px"><h1 style="font-size:64px;margin:0">Album 5</h1></div>${rows}</section></div>`;
};
// as `__close`, but Spotify swaps its page out before the way home hears of it: the record carries the page taken at ✕
(window as any).__closeLate = () => {
  const real = () => document.querySelector('.main-view-container:not(.nib-home-copy)')!;
  const x = document.querySelector<HTMLElement>('.nib-sleeve-x')!;
  const back = spotify.back.bind(spotify);
  spotify.back = () => { real().innerHTML = '<p style="color:#fff;padding:40px">Loading…</p>'; back(); spotify.back = back; };
  x.click();
  setTimeout(() => (real().innerHTML = gridHtml), 350);
};
// the page report (Option-right-click in the sleeve), on whatever the stand-in shows
import { pageReport } from '../../src/lib/pagereport';
(window as any).__report = () => pageReport(spotify);

// Spotify's pages as the owner's Spotify draws them (hashed class names; its colours in its own stylesheet, not its
// variables), for src/lib/legible.ts. `__drive()`: the playlist "Drive" in its own light room, its header Spotify's
// dark blue. `__whatsNew()`: one of Spotify's other pages, on a light room.
import { startLegible } from '../../src/lib/legible';
startLegible({ ownView: () => spotify.location().startsWith('/accueil') });
const spotifyCss = document.createElement('style');
spotifyCss.textContent = `.Root__main-view{background:#121212}.k1{color:#fff;font:700 48px sans-serif}.k2{color:#b3b3b3}.k3{color:#fff}.k4{color:#1ed760}.k5{background-color:rgb(32,48,120)}.k6{background-image:linear-gradient(rgba(0,0,0,.6),#121212)}.k7{height:56px;display:flex;align-items:center;gap:16px;padding:0 24px}.k8{background:#2a2a2a;color:#fff;border-radius:500px;padding:6px 14px}`;
document.head.appendChild(spotifyCss);
const songRows = (n: number) => Array.from({ length: n }, (_, i) => `<div role="row" class="k7"><span class="k2">${i + 1}</span><div><div class="k${i === 2 ? 4 : 3}">Song ${i + 1}</div><a class="k2">Some artist</a></div><span class="k2" style="margin-left:auto">3:2${i % 10}</span></div>`).join('');
(window as any).__drive = () => {
  spotify.navigate('/playlist/drive');
  const page = document.querySelector<HTMLElement>('.main-view-container:not(.nib-home-copy)')!;
  page.innerHTML = `<div class="main-view-container__scroll-node" style="height:100%;overflow:auto"><section data-testid="playlist-page"><div class="k5" style="padding:40px;height:260px;display:flex;align-items:end"><h1 class="k1">Drive</h1></div><div class="k6" style="height:80px;padding:16px 40px"><span class="k8">▶</span></div><div role="grid">${songRows(30)}</div></section></div>`;
  // a light room (the stand-in has no cover for sleeve.ts to give the page its own; pageIsLight reads either alike)
  document.documentElement.dataset.ground = 'light';
  for (const [k, v] of Object.entries({ '--nib-room': '#eadfc8', '--nib-ink': '#2a2118', '--nib-muted': '#6d5f4e', '--nib-panel': '#f3ead8', '--nib-glass2': 'rgba(0,0,0,.1)', '--nib-line': 'rgba(0,0,0,.1)' })) document.documentElement.style.setProperty(k, v);
};
(window as any).__whatsNew = () => {
  spotify.navigate('/content-feed');
  document.documentElement.dataset.ground = 'light';
  for (const [k, v] of Object.entries({ '--nib-room': '#e9e1d3', '--nib-ink': '#221c16', '--nib-muted': '#6b6156', '--nib-glass': 'rgba(0,0,0,.06)' })) document.documentElement.style.setProperty(k, v);
  const page = document.querySelector<HTMLElement>('.main-view-container:not(.nib-home-copy)')!;
  page.innerHTML = `<div class="main-view-container__scroll-node" style="height:100%;overflow:auto;padding:40px 120px"><h1 class="k1">What's New</h1><p class="k3">The latest releases from artists, podcasts, and shows you follow.</p><span class="k8">Music</span> <span class="k8">Podcast &amp; Shows</span><h2 class="k1" style="font-size:28px">New</h2>${songRows(8)}</div>`;
};
// `__menu()`: one of Spotify's right-click menus, a portal at the end of <body>, as it draws it
import { startMenus } from '../../src/lib/menus';
startMenus();
(window as any).__menu = () => {
  document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;left:300px;top:300px;z-index:99"><ul role="menu" style="list-style:none;margin:0;padding:4px;width:240px;background:#282828;border-radius:4px;font:14px sans-serif">${['Add to queue', 'Go to artist', 'Custom order', 'Title', 'Date added'].map((t, i) => `<li><button role="menuitem" class="k3" style="all:unset;display:block;padding:12px;width:216px;${i === 2 ? 'color:#1ed760' : ''}">${t}</button></li>`).join('')}</ul></div>`);
};

// The full-screen player over it all (src/parts/FullScreen.svelte): `__full()` opens it on a fake record.
import { openFullScreen, startFullScreen } from '../../src/lib/fullscreen';
import { fakeTrack } from '../../src/spotify/fake';
(window as any).__full = () => {
  const s = createFakeSpotify();
  const songs = [1, 2, 3].map((n) => ({ ...fakeTrack(`Song ${n}`, 'spotify:album:a3', 200_000), coverUrl: cover(3) }));
  s.play(songs, 'spotify:album:a3', 0);
  startFullScreen(s, { tickMs: 100 });
  openFullScreen();
};
