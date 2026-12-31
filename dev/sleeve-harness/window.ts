// nibify's own parts in a stand-in Spotify window, all running as in extension.ts, for looks and timings:
// window.html?light. `window.nib` drives it. Shots and background cost: window.cjs.
import fonts from '../../src/theme/fonts.css?inline';
import compact from '../../vendor/spicetify-compact/spicetify/Themes/Compact/user.css?inline';
import accueil from '../../vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js?raw';
import theme from '../../src/theme/nibify.css?inline';
import skins from '../../src/theme/skins.css?inline';
import { mount } from 'svelte';
import { startRoom } from '../../src/lib/room.svelte';
import { startVines } from '../../src/lib/vinesOn.svelte';
import { startAhead } from '../../src/lib/ahead';
import { startDrags } from '../../src/twod/drag';
import { startDrops } from '../../src/twod/drop';
import { dressCards } from '../../src/twod/cards';
import { onRounds, roundOf, startRounds } from '../../src/lib/round';
import { playRecord } from '../../src/lib/playRecord';
import { startFullScreen, openFullScreen } from '../../src/lib/fullscreen';
import { startLocks, startSheet } from '../../src/lib/lock.svelte';
import { startLegible } from '../../src/lib/legible';
import { startMarks } from '../../src/lib/marks';
import { startMenus } from '../../src/lib/menus';
import { startPictures } from '../../src/lib/pictures';
import { startPageRooms } from '../../src/lib/pageRoom';
import { startLinks } from '../../src/lib/links';
import { homeChanged, ownHome } from '../../src/home';
import { startLibrary } from '../../src/library.svelte';
import { startDrawnSlowly } from '../../src/lib/drawnSlowly';
import { startSetup, openSetup } from '../../src/lib/setup.svelte';
import { startSettingsButton } from '../../src/settingsButton';
import { startTopBar } from '../../src/topBar';
import * as settings from '../../src/lib/settings.svelte';
import * as own from '../../src/lib/own.svelte';
import { startPlayerMode } from '../../src/playerMode.svelte';
import { startSleep, sleepIn } from '../../src/lib/sleep.svelte';
import Sidebar from '../../src/parts/Sidebar.svelte';
import { createFakeSpotify, fakeTrack } from '../../src/spotify/fake';
import type { LibraryNode } from '../../src/spotify/adapter';

const q = new URLSearchParams(location.search);
// (the 2D view's own styles, from its CSS string)
const twod = accueil.slice(accueil.indexOf('const CSS = `') + 13).split('\n`;')[0]!;
for (const css of [fonts, compact, twod, theme, skins]) document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
document.body.classList.add('nibify');
document.body.style.margin = '0';
const cover = (i: number) => {
  const c = Object.assign(document.createElement('canvas'), { width: 300, height: 300 });
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 300, 300);
  const l = q.has('light') ? 34 : 0;
  grad.addColorStop(0, `hsl(${(i * 47 + 200) % 360} 62% ${46 + l}%)`);
  grad.addColorStop(1, `hsl(${(i * 47 + 250) % 360} 55% ${22 + l * 1.6}%)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 300, 300);
  g.fillStyle = `hsl(${(i * 47 + 220) % 360} 80% 78%)`;
  g.beginPath();
  g.arc(150 + (i % 5) * 14, 160, 70, 0, 7);
  g.fill();
  return c.toDataURL();
};
/** a wide picture, light and dark in it, as an artist's own */
const banner = () => {
  const c = Object.assign(document.createElement('canvas'), { width: 2000, height: 860 });
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 860);
  for (const [at, col] of [[0, '#20304f'], [0.45, '#e79a6b'], [0.6, '#fbe6c4'], [0.61, '#23405c'], [1, '#0a1624']] as const) sky.addColorStop(at, col);
  g.fillStyle = sky;
  g.fillRect(0, 0, 2000, 860);
  g.fillStyle = '#121a28';
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(820 + i * 130, 300 + (i % 2) * 24, 40, 0, 7);
    g.fill();
    g.fillRect(780 + i * 130, 335 + (i % 2) * 24, 80, 260);
  }
  return c.toDataURL('image/jpeg');
};
const covers = Array.from({ length: 24 }, (_, i) => cover(i));
const NAMES = ['Paper Lanterns', 'Slow Harbour', 'The Long Way Round', 'Glasshouse', 'Nine Lives in Neon', 'Ferry Lights', 'Undertow', 'Soft Machines', 'Winter Coat', 'A Room with No Corners', 'Halogen', 'Goodnight, Avenue'];
const TITLES = ['Harbour Lights', 'Second Summer', 'The Glass Hour', 'Low Tide', 'Paper Moons', 'Northbound'];
const artist = (n: string) => ({ name: n, uri: `spotify:artist:${n.toLowerCase().replace(/\W/g, '')}` });
const albums = covers.map((coverUrl, i) => {
  const uri = `spotify:album:a${i}`;
  const name = TITLES[i % 6]!;
  // (?singles: two of them are)
  const songs = (q.has('singles') && (i === 1 || i === 13) ? NAMES.slice(0, 3) : NAMES).map((n, k) => ({ ...fakeTrack(`${n} ${i || ''}`.trim(), uri, 150_000 + ((k * 37) % 120) * 1000), name: n, artists: [artist('Sea Band')], album: { name, uri }, coverUrl, disc: 1, n: k + 1 }));
  return { uri, name, artists: [artist('Sea Band')], coverUrl, songs };
});
const WORDS = ['Paper lanterns on the water', 'Drifting out beyond the pier', 'You said you’d wait until September', 'September came, and you’re not here', '', 'Oh, the harbour lights are burning', 'Low and gold along the bay', 'Every ship that’s homeward turning', 'Turns a little more away'];
const lyrics = { synced: true, provider: 'Musixmatch', lines: Array.from({ length: 36 }, (_, i) => ({ ms: 4000 + i * 3500, text: WORDS[i % WORDS.length]! })) };
const list = (i: number, name: string): LibraryNode => ({ kind: 'playlist', uri: `spotify:playlist:p${i}`, name, pinned: i === 0, imageUrl: covers[(i * 5) % 24]!, owner: 'you' });
const library: LibraryNode[] = [list(0, 'In a sea mood'), { kind: 'folder', uri: 'spotify:folder:f', name: 'Evenings', pinned: false, items: [list(1, 'Slow cooking'), list(2, 'Late trains')] }, { kind: 'folder', uri: 'spotify:folder:g', name: 'Weekends', pinned: false, items: [list(31, 'Sat'), list(32, 'Sun'), list(33, 'Mon')] }, { kind: 'folder', uri: 'spotify:folder:h', name: 'Work', pinned: false, items: [list(34, 'A'), list(35, 'B'), list(36, 'C'), list(37, 'D')] }, ...['Rainy Sunday', 'Road trip', 'Kitchen dancing', 'Focus', 'Old favourites', 'New this month'].map((n, i) => list(i + 3, n))];
// (?lists=1000: a long library)
for (let i = 9; i < Number(q.get('lists') ?? 0); i++) library.push(list(i, `List ${i}`));
const spotify = createFakeSpotify({
  ...(new URLSearchParams(location.search).has('cant') ? { cant: { shuffle: true as const, repeatAll: true as const, repeatOne: true as const } } : {}),
  start: '/accueil',
  stored: { 'accueil:moods': JSON.stringify({ items: Object.fromEntries(albums.flatMap((a, i) => [[a.uri, i % 3 ? ['Chill'] : ['Intense']], ...a.songs.map((s) => [s.uri, i % 3 ? ['Chill'] : ['Intense']])])) }) },
  albums,
  recommended: albums.slice(1, 24).map((a, i) => ({ ...a.songs[i % a.songs.length]!, uri: `spotify:track:rec${i}` })),
  radio: [{ ...fakeTrack('Tideline', 'spotify:album:new'), artists: [artist('The Undertows')], album: { name: 'Glass Weather', uri: 'spotify:album:new' }, coverUrl: cover(31) }],
  library,
  playlists: [{ uri: 'spotify:playlist:empty', name: 'Nothing yet', songs: [] }, { uri: 'spotify:playlist:p0', name: 'In a sea mood', songs: albums.flatMap((a) => a.songs).slice(0, 200).map((s, k) => ({ ...s, addedAt: Date.now() - k * 86_400_000 })) }, ...library.flatMap((n) => (n.kind === 'folder' ? n.items : [n])).filter((n) => n.uri !== 'spotify:playlist:p0').map((n, i) => ({ uri: n.uri, name: n.name, songs: albums[i % albums.length]!.songs }))],
  lyrics: Object.fromEntries(albums[0]!.songs.map((s) => [s.uri, lyrics])),
  discographies: [{ ...artist('Sea Band'), imageUrl: covers[3]!, monthlyListeners: 1_234_567, bannerUrl: q.has('nobanner') ? null : banner(), topAlbums: [0, 5, 10, 15].map((i) => albums[i]!.uri), popular: albums.slice(0, 10).map((a, i) => ({ uri: a.songs[i]!.uri, name: a.songs[i]!.name, artists: a.artists, albumUri: a.uri, coverUrl: a.coverUrl, durationMs: a.songs[i]!.durationMs, plays: Math.round(312_345_678 / (i + 1.3)) })), releases: albums.map((a, i) => ({ uri: a.uri, name: a.name, coverUrl: a.coverUrl, kind: (['album', 'single', 'ep', 'single', 'compilation'] as const)[i % 5]!, date: `${2026 - i}-05-07`, songs: 12 })) }],
  artists: [{ ...artist('Sea Band'), imageUrl: covers[3]!, monthlyListeners: 1_234_567, bio: 'Four friends from a harbour town, recording between ferry shifts since 2011.', followers: 420_000 }],
});
const wide = q.has('wide');
const card = (i: number) => {
  const uri = i === 5 ? 'spotify:playlist:p0' : `spotify:album:a${i % 24}`;
  if (wide) return `<div class="acc-tile" tabindex="0" data-uri="${uri}" title="x"><div class="acc-tile-img"><img src="${covers[i % 24]}"><button class="acc-tile-play"></button></div><div class="acc-tile-name">${i === 5 ? 'In a sea mood' : TITLES[i % 6]}</div></div>`;
  return `<div class="acc-card" tabindex="0" data-uri="${uri}"><div class="acc-cover"><img style="width:100%;display:block" src="${covers[i]}"></div><div class="acc-name">${i === 5 ? 'In a sea mood' : TITLES[i % 6]}</div><div class="acc-sub">Sea Band</div></div>`;
};
document.body.insertAdjacentHTML(
  'afterbegin',
  `<div id="main" class="Root__top-container" style="display:grid;grid-template:64px minmax(0,1fr) / 250px minmax(0,1fr) 320px;height:100vh">
  <header id="global-nav-bar" class="Root__globalNav" style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;padding:0 151px 0 16px"><div style="display:flex;align-items:center;gap:8px"><button class="custom-navlink custom-navlinks-active" aria-label="Home" style="width:48px;height:48px;border-radius:50%"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/></svg></button><button class="custom-navlink" aria-label="CD Shelf" style="width:48px;height:48px;border-radius:50%"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a9 9 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0"/></svg></button></div><div class="main-globalNav-searchContainer" style="display:flex;align-items:center"><button aria-label="Home" style="width:48px;height:48px;border-radius:50%"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 1.515a3 3 0 0 0-3 0L3 5.845a2 2 0 0 0-1 1.732V21a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-6h4v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V7.577a2 2 0 0 0-1-1.732z"/></svg></button><form><input placeholder="What do you want to play?" style="width:480px;height:44px;border:0;border-radius:99px;padding:0 20px;background:var(--nib-glass);color:var(--nib-ink)"></form></div><div style="display:flex;align-items:center;gap:16px"><button aria-label="What's New" style="background:none;border:0;padding:8px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 17V11a6 6 0 0 1 12 0v6zM10 20h4"/></svg></button><button aria-label="Friend Activity" style="background:none;border:0;padding:8px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5a3 3 0 1 0 .01 0M5 20a7 7 0 0 1 14 0"/></svg></button><button data-testid="user-widget-link" aria-label="me" style="width:48px;height:48px;border-radius:50%"><img alt="" src="${covers[3]}" style="width:32px;height:32px;border-radius:50%"></button></div></header>
  <nav id="Desktop_LeftSidebar_Id" class="Root__nav-bar" style="grid-area:2/1;min-height:0;display:flex;flex-direction:column"><nav class="main-navBar-mainNav" style="flex:1;min-height:0"><div class="main-yourLibraryX-libraryContainer" style="height:100%;overflow:auto"><div class="main-yourLibraryX-rootListHeader" style="display:flex;align-items:center;gap:6px;padding:0 8px;height:34px"><div><button class="x-filterBox-expandButton" aria-label="Search in Playlists"><svg width="14" height="14" viewBox="0 0 16 16"><path d="M7 1.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5zM.25 7a6.75 6.75 0 1 1 12.1 4.1l3.2 3.2-1.1 1-3.1-3.1A6.75 6.75 0 0 1 .25 7z"/></svg></button><div class="x-filterBox-filterInputContainer"><input class="x-filterBox-filterInput" placeholder="Search in Playlists"></div></div><div><button aria-label="${q.get('view') ?? 'Recents, Default list view'}"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M15 14.5H5V13h10v1.5zm0-5.75H5v-1.5h10v1.5zM15 3H5V1.5h10V3zM3 3H1V1.5h2V3zm0 11.5H1V13h2v1.5zm0-5.75H1v-1.5h2v1.5z"/></svg></button></div></div></div></nav></nav>
  <div class="Root__main-view" style="grid-area:2/2;font-family:Manrope;color:var(--nib-ink);position:relative;overflow:hidden"><div class="main-view-container" style="height:100%"><div class="main-view-container__scroll-node" style="height:100%;overflow-y:auto"><div class="acc-page" style="padding:32px 24px"><section class="acc-section"><h2 class="acc-title">Albums</h2><div class="acc-grid" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:22px">${covers.map((_, i) => card(i)).join('')}</div></section></div></div></div></div>
  <div class="Root__right-sidebar" id="right" style="grid-area:2/3;min-height:0"></div></div>`,
);
settings.setLibrary(!wide);
if (wide) {
  document.body.classList.add('acc-app', 'acc-compact-rows');
  (document.querySelector('#main') as HTMLElement).style.gridTemplate = '56px minmax(0,1fr) 88px / 0 minmax(0,1fr) 428px';
  document.querySelector('.acc-grid')!.outerHTML = `<div class="acc-tiles">${Array.from({ length: 88 }, (_, i) => card(i)).join('')}</div>`;
}
// (?theirs: Spotify's own Home and library, as the owner's Report 19 has them)
if (q.has('theirs')) {
  const pill = (t: string, on: boolean) => `<button role="checkbox" aria-checked="${on}" aria-label="${t}" style="border:0;padding:0;background:none"><span class="${on ? 'encore-inverted-light-set' : ''}" style="display:block;padding:8px 12px;border-radius:99px;font:14px Manrope;background:${on ? '#fff' : 'var(--background-tinted-base,#2a2a2a)'};color:${on ? '#000' : 'var(--text-base,#fff)'}">${t}</span></button>`;
  const text = (t: string, soft = false) => `<div style="font:${soft ? 400 : 600} 14px Manrope;color:var(--text-${soft ? 'subdued' : 'base'},#fff);margin-top:6px">${t}</div>`;
  const shelf = (n: number) => `<section data-testid="component-shelf" style="position:relative;margin-top:32px"><h2 style="font:800 24px Manrope;color:var(--text-base,#fff);margin:0 0 12px">${['Made for you', 'Jump back in', 'Popular albums'][n % 3]}</h2><div style="display:grid;grid-auto-flow:column;grid-auto-columns:180px;gap:20px;overflow:hidden">${Array.from({ length: 12 }, (_, i) => `<div><img src="${covers[(n * 5 + i) % 24]}" style="width:180px;height:180px;border-radius:6px;display:block"><div id="card-title-spotify:album:a${(n * 5 + i) % 24}" style="margin:0">${text(TITLES[i % 6]!)}</div>${text('Sea Band', true)}</div>`).join('')}</div><div class="search-searchCategory-carouselButton" style="position:absolute;right:8px;top:110px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.17)"><svg width="16" height="16" viewBox="0 0 16 16" fill="#b3b3b3"><path d="M4.7 0a1 1 0 0 0-.7 1.7L10.3 8 4 14.3a1 1 0 0 0 1.4 1.4L13.1 8 5.4.3A1 1 0 0 0 4.700 0"/></svg></div></section>`;
  document.querySelector('.main-view-container__scroll-node')!.innerHTML = `<section data-testid="home-page" style="position:relative"><div class="main-home-homeHeader" style="position:absolute;z-index:-1;inset:0 0 auto;height:256px;background:linear-gradient(rgb(83,120,160),transparent)"></div><div class="main-home-filterChipsContainer" style="position:sticky;top:0;z-index:2;display:flex;gap:8px;padding:16px 24px">${pill('All', true)}${pill('Music', false)}${pill('Podcasts', false)}</div><div style="padding:0 24px 40px"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${Array.from({ length: 8 }, (_, i) => `<div class="view-homeShortcutsGrid-shortcut" style="display:flex;align-items:center;gap:12px;height:48px;border-radius:4px;overflow:hidden;background:var(--background-tinted-base,#2a2a2a)"><img src="${covers[i + 6]}" style="width:48px;height:48px">${text(TITLES[i % 6]!)}</div>`).join('')}</div>${[0, 1, 2].map(shelf).join('')}</div></section>`;
  document.querySelector('.main-yourLibraryX-libraryContainer')!.innerHTML = `<div><header class="main-yourLibraryX-header" style="display:flex;justify-content:space-between;padding:12px 16px"><h1 style="font:700 16px Manrope;margin:0;color:var(--text-base,#fff)">Your Library</h1><button aria-label="Create" style="display:flex;align-items:center;gap:8px;height:36px;border:0;border-radius:99px;padding:0 16px;background:#1f1f1f;color:var(--text-base,#fff)"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M7 1h2v6h6v2H9v6H7V9H1V7h6z"/></svg><span style="font:700 14px Manrope">Create</span></button></header><div class="main-yourLibraryX-filterArea" style="padding:0 16px 8px;display:flex;gap:16px;justify-content:space-between"><div class="search-searchCategory-contentArea" style="position:relative"><div role="listbox" aria-label="Filter options" style="display:flex;gap:8px">${pill('Playlists', false)}${pill('Albums', true)}</div></div><div class="main-yourLibraryX-libraryFilter"><div class="x-filterBox-filterInputContainer" style="position:relative;width:188px;height:32px"><input class="x-filterBox-filterInput" placeholder="Search in Your Library" style="box-sizing:border-box;width:188px;height:32px;border:0;border-radius:4px;padding:0 8px 0 32px;font:14px Manrope;background:rgba(255,255,255,.1);color:#fff"><div class="x-filterBox-overlay" style="position:absolute;inset:0;pointer-events:none"><svg width="16" height="16" viewBox="0 0 16 16" style="position:absolute;left:8px;top:8px;fill:rgba(255,255,255,.7)"><path d="M7 1.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5M.25 7a6.75 6.75 0 1 1 12.1 4.1l3.1 3.1-1 1-3.2-3A6.75 6.75 0 0 1 .25 7"/></svg></div></div></div></div></div><div class="main-yourLibraryX-libraryRootlist"><div class="main-yourLibraryX-rootListHeader"></div><ul role="grid" style="list-style:none;margin:0;padding:8px">${covers.map((c, i) => `<li role="row" style="display:flex;gap:12px;padding:8px"><img src="${c}" style="width:48px;height:48px;border-radius:4px"><div>${text(TITLES[i % 6]!)}<div style="font:13px Manrope;color:var(--text-subdued,#b3b3b3)">Album • Sea Band</div></div></li>`).join('')}</ul></div>`;
  settings.setHome('spotify');
  // (&expanded: the library opened over the page)
  if (q.has('expanded')) (document.querySelector('.Root__nav-bar') as HTMLElement).style.cssText += ';grid-area:2/1/3/3;z-index:3';
  spotify.replace('/');
}
startRoom(spotify);
startVines();
startAhead(spotify);
startMarks();
startMenus();
startPictures();
startDrawnSlowly();
startLibrary(spotify);
const cards = dressCards({ playing: () => [spotify.nowPlaying().track?.album.uri, spotify.nowPlaying().contextUri], play: (u) => playRecord(spotify, u), round: roundOf, rev: () => rounds });
let rounds = 0;
startRounds(spotify);
onRounds(() => (rounds++, cards.refresh()));
spotify.onSongChange(() => cards.refresh());
startDrops(spotify);
startLinks(spotify);
ownHome(spotify);
homeChanged(spotify);
startDrags(spotify);
startPageRooms(spotify);
startLegible({ ownView: () => spotify.location().startsWith('/accueil') });
// ?wide&bar: the owner's own window (his Report 12): Spotify's bottom bar and Now Playing panel, as they're built
if (q.has('bar')) {
  const ico = '<span class="button__icon-wrapper" style="display:inline-flex"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 2l10 6-10 6z"/></svg></span>';
  const btn = (id: string, label: string) => `<button data-testid="${id}" aria-label="${label}" style="border:0">${ico}</button>`;
  // (as Spotify 1.3.14's: the owner's Report 16)
  const area = 'position:absolute;inset:0;overflow:hidden';
  const line = (id: string, w: string, at: number) => `<div class="playback-progressbar playback-progressbar-isInteractive" ${id} style="position:relative;height:12px;${w}"><div class="progress-bar" data-testid="progress-bar" style="height:12px"><div class="x-progressBar-progressBarBg" style="position:absolute;top:50%;transform:translateY(-50%);height:4px;width:100%"><div class="x-progressBar-progressBarTrack" style="${area}"><div class="x-progressBar-sliderArea" style="${area}"><div class="x-progressBar-progressFillColor" style="height:4px;width:100%;visibility:hidden;transform:translateX(-40%)"></div></div><div class="x-progressBar-sliderArea" style="${area}"><div class="x-progressBar-fillColor" style="height:4px;width:100%;transform:translateX(-${100 - at}%)"></div></div></div><div class="tip" style="position:absolute;left:60%;top:-30px;width:44px;height:24px">1:21</div><div class="progress-bar__slider" data-testid="progress-bar-handle" style="position:absolute;left:${at}%;margin-left:-6px;width:12px;height:12px"></div></div></div></div>`;
  const bar = document.createElement('div');
  bar.className = 'Root__now-playing-bar';
  bar.style.cssText = 'grid-area:3/1/4/4;padding:8px 8px 8px 0;box-sizing:border-box';
  bar.innerHTML = `<aside class="main-nowPlayingBar-container" data-testid="now-playing-bar" style="height:72px"><div class="main-nowPlayingBar-nowPlayingBar" style="display:flex;align-items:center;height:72px">
    <div class="main-nowPlayingBar-left" style="width:30%;padding-left:8px"><div data-testid="now-playing-widget-v2" style="display:flex;align-items:center"><div class="main-coverSlotCollapsed-container" data-testid="cover-art-container"><button class="main-nowPlayingWidget-coverArtContainer" data-testid="cover-art-button" style="border:0;padding:0"><div class="main-nowPlayingWidget-coverArt"><div class="cover-art" style="width:56px;height:56px"></div></div></button></div>
      <div class="main-nowPlayingWidget-trackInfo" style="margin:0 16px 0 16px"><div><a data-testid="context-item-link"><span>The Long Way Round</span></a></div><div data-testid="context-item-info-subtitles"><span><a>Sea Band</a></span></div></div>${btn('like', 'Add to Liked Songs')}</div></div>
    <div class="main-nowPlayingBar-center" style="width:40%;display:flex;justify-content:center"><div class="player-controls" data-testid="player-controls" style="width:722px"><div class="player-controls__buttons" style="display:flex;justify-content:center;gap:16px;margin-bottom:8px"><div class="player-controls__left" style="display:flex;gap:8px">${btn('sh', 'Shuffle').replace('data-testid="sh"', `aria-checked="${q.get('sh') ?? 'true'}"`)}${btn('control-button-skip-back', 'Previous')}</div><button data-testid="control-button-playpause" style="border:0;background:none"><span>${ico}</span></button><div class="player-controls__right" style="display:flex;gap:8px">${btn('control-button-skip-forward', 'Next')}${btn('control-button-repeat', 'Repeat').replace('aria-label', `aria-checked="${q.get('rep') ?? 'false'}" aria-label`)}</div></div>
      <div class="playback-bar" style="display:flex;align-items:center;gap:8px"><div data-testid="playback-position" style="width:50px;text-align:right">1:28</div><div style="flex:1;display:flex">${q.has('saber') ? '<div style="width:82px;height:12px;background:linear-gradient(#aaa,#555);border-radius:3px"></div>' : ''}${line('data-testid="playback-progressbar"', 'flex:1', +(q.get('at') ?? 46))}</div><div data-testid="playback-duration" style="width:50px">-1:41</div></div></div></div>
    <div class="main-nowPlayingBar-right" style="width:30%"><div class="main-nowPlayingBar-extraControls" style="display:flex;justify-content:flex-end;align-items:center;padding-right:8px"><button data-testid="lyrics-button">l</button><div>${btn('control-button-queue', 'Queue')}</div><span>${btn('dev', 'Connect to a device')}</span><div class="main-nowPlayingBar-volumeBar" data-testid="volume-bar" style="display:flex;align-items:center;flex:0 1 125px">${btn('volume-bar-toggle-mute-button', 'Mute')}<div style="flex:1">${line('', '', +(q.get('vol') ?? 60))}</div></div>${btn('pip-toggle-button', 'Open Miniplayer')}${btn('fullscreen-mode-button', 'Full screen')}</div></div></div></aside>`;
  document.querySelector('#main')!.append(bar);
  settings.setPlayer('modified');
  document.querySelector('#right')!.innerHTML = `<div class="Root__right-sidebar-peek"><aside aria-label="Now playing view"><div><div class="main-nowPlayingView-nowPlayingWidget" style="padding:0 16px"><div data-testid="cover-art-slot"></div></div><div style="padding:16px"><div class="main-nowPlayingView-contextItemInfo"><a><h2 style="margin:0;color:var(--text-base);font-family:Manrope">The Long Way Round</h2></a><span style="color:var(--text-subdued);font-family:Manrope">Sea Band</span></div><div><div data-testid="lyrics-npv-section" class="main-nowPlayingView-section"><div style="padding:16px 16px 8px"><h2 style="margin:0;font-size:16px">Lyrics</h2></div></div></div></div></div></aside></div>`;
}
// &canvas=dark|bright|half: a Canvas playing behind the panel, with Spotify's shades over it, as his Report 12 has it
if (q.has('canvas')) {
  const kind = q.get('canvas');
  const c = Object.assign(document.createElement('canvas'), { width: 180, height: 320 });
  const g = c.getContext('2d')!;
  let n = 0;
  const draw = () => {
    n++;
    g.fillStyle = kind === 'dark' ? '#1c1c1e' : kind === 'bright' ? '#f4efe6' : '#f1ece4';
    g.fillRect(0, 0, 180, 320);
    if (kind === 'half') { g.fillStyle = '#17181c'; g.fillRect(0, 150, 180, 170); }
    g.fillStyle = kind === 'dark' ? '#55555a' : '#d8a8a0';
    g.beginPath(); g.arc(90 + Math.sin(n / 9) * 30, 110, 50, 0, 7); g.fill();
  };
  draw();
  const rec = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm' });
  const bits: Blob[] = [];
  rec.ondataavailable = (e) => bits.push(e.data);
  rec.onstop = () => {
    const v = document.querySelector<HTMLVideoElement>('.main-nowPlayingView-canvasContainer video')!;
    v.src = URL.createObjectURL(new Blob(bits, { type: 'video/webm' }));
    void v.play();
  };
  document.querySelector('[data-testid="cover-art-slot"]')!.outerHTML = `<div class="main-nowPlayingView-canvasContainer" style="position:relative;height:388px"><div class="main-nowPlayingView-canvasVisualEnhancement" style="position:absolute;left:-16px;top:-64px;width:420px;height:752px"><div style="height:100%;position:relative"><div style="height:100%"><video muted loop style="width:100%;height:747px;object-fit:cover"></video></div><div style="position:absolute;inset:0">${kind === 'bright' || kind === 'half' ? '' : '<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.5) 0%, rgba(0,0,0,0) 30%)"></div>'}<div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(0,0,0,.15) 0%, rgba(0,0,0,0) 40%)"></div></div></div></div></div>`;
  const panel = document.querySelector<HTMLElement>('.main-nowPlayingView-nowPlayingWidget')!;
  // (Spotify's Switch to video, before the song's name)
  panel.nextElementSibling!.insertAdjacentHTML('afterbegin', '<div class="zSYd" style="height:32px"><button style="height:32px;border:0;border-radius:16px;padding:0 16px;background:#343434;color:#fff;font:700 13px Manrope"><span>Switch to video</span></button></div>');
  panel.closest('aside')!.firstElementChild!.insertAdjacentHTML('afterbegin', '<div style="position:absolute;z-index:3;padding:20px 16px;font:700 16px Manrope;color:var(--text-base)"><a style="color:var(--text-base)">Beatopia</a></div>');
  (panel.nextElementSibling as HTMLElement).style.position = 'relative';
  (document.querySelector('#right') as HTMLElement).style.overflow = 'auto';
  rec.start();
  const run = setInterval(draw, 50);
  setTimeout(() => { clearInterval(run); rec.stop(); }, 700);
}
if (!q.has('setup')) localStorage.setItem('nibify:setup', '1');
startSetup(spotify);
(window as unknown as { openSetup: () => void }).openSetup = openSetup;
startSleep(spotify);
startPlayerMode(spotify, { sidebar: document.createElement('div'), openPanel: () => {} });
const host = document.createElement('div');
host.id = 'nibify-sidebar';
host.style.height = '100%';
if (!q.has('bar')) {
  document.querySelector('#right')!.append(host);
  mount(Sidebar, { target: host, props: { spotify } });
}
startFullScreen(spotify);
startLocks(spotify);
startSheet();
// (Windows' own shade over the window's corner)
if (q.has('win')) document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;top:0;right:0;width:135px;height:64px;z-index:2147483640;pointer-events:none;background:#00000087"></div>');
startSettingsButton(spotify);
startTopBar({ windows: q.has('win'), spotify });
// time passes
setInterval(() => !spotify.nowPlaying().paused && spotify.playTo(spotify.nowPlaying().positionMs + 200), 200);
Object.assign(window, { nib: { spotify, own, settings, sleepIn, openFullScreen, albums, play: (a = 0, s = 0) => spotify.play(albums[a]!.songs, albums[a]!.uri, s) } });
