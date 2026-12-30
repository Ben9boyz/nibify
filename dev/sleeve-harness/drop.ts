// The 2D view's drop-down and nibify's own sleeve (src/twod/drop.ts, src/twod/pull.ts) on a stand-in grid, for looks
// and timings: drop.html?opens=drop|sleeve&n=<playlist songs>. Shots and frame times: drop.cjs.
import { roundOf, startRounds } from '../../src/lib/round';
import { playRecord } from '../../src/lib/playRecord';
import fonts from '../../src/theme/fonts.css?inline';
import compact from '../../vendor/spicetify-compact/spicetify/Themes/Compact/user.css?inline';
import theme from '../../src/theme/nibify.css?inline';
import skins from '../../src/theme/skins.css?inline';
import { startDrops } from '../../src/twod/drop';
import { dressCards } from '../../src/twod/cards';
import { setAlbumOpens } from '../../src/lib/settings.svelte';
import { createFakeSpotify, fakeTrack } from '../../src/spotify/fake';

const q = new URLSearchParams(location.search);
for (const css of [fonts, compact, theme, skins]) document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
document.body.classList.add('nibify');
document.body.style.cssText = 'margin:0;background:var(--nib-room,#14110f)';
const cover = (i: number) => {
  const c = Object.assign(document.createElement('canvas'), { width: 300, height: 300 });
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 300, 300);
  grad.addColorStop(0, `hsl(${(i * 47) % 360} 62% 46%)`);
  grad.addColorStop(1, `hsl(${(i * 47 + 50) % 360} 55% 22%)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 300, 300);
  g.fillStyle = `hsl(${(i * 47 + 20) % 360} 80% 78%)`;
  g.beginPath();
  g.arc(150 + (i % 5) * 14, 160, 70, 0, 7);
  g.fill();
  return c.toDataURL();
};
const covers = Array.from({ length: 60 }, (_, i) => cover(i));
const artist = (n: string) => ({ name: n, uri: `spotify:artist:${n.toLowerCase().replace(/\W/g, '')}` });
const NAMES = ['Paper Lanterns', 'Slow Harbour', 'The Long Way Round', 'Glasshouse', 'Nine Lives in Neon', 'Ferry Lights', 'Undertow', 'Soft Machines', 'Winter Coat', 'A Room with No Corners', 'Halogen', 'Goodnight, Avenue'];
const songs = (n: number, uri: string, list: boolean) =>
  Array.from({ length: n }, (_, k) => ({
    ...fakeTrack(`${NAMES[k % 12]}${k > 11 ? ` ${k}` : ''}`, uri, 150_000 + ((k * 37) % 120) * 1000),
    artists: list || k === 3 ? [artist('Sea Band'), ...(k % 3 ? [] : [artist('Low Tide')])] : [artist('Sea Band')],
    album: { name: `Album ${k % 60}`, uri: list ? `spotify:album:a${k % 60}` : uri },
    coverUrl: covers[k % 60]!,
    disc: 1,
    n: k + 1,
    streams: Math.round(9e8 / (k + 1)),
    addedAt: list ? Date.now() - k * 86_400_000 : undefined,
  }));
const albums = Array.from({ length: 60 }, (_, i) => ({ uri: `spotify:album:a${i}`, name: i % 2 ? `Album ${i}` : 'Fake Harbour Lights', artists: [artist('Sea Band')], coverUrl: covers[i]!, songs: songs(i === 2 ? 1 : i === 3 ? 28 : i === 4 ? 46 : 12, `spotify:album:a${i}`, false).map((s, k) => ((i === 3 || i === 4) && k > 15 ? { ...s, disc: 2, n: k - 15 } : s)) }));
const listUri = 'spotify:playlist:p';
const spotify = createFakeSpotify({ start: '/accueil', albums, artists: [{ uri: artist('Sea Band').uri, name: 'Sea Band', imageUrl: covers[3]!, monthlyListeners: null, bio: '' }], recommended: albums.slice(12, 40).map((a, i) => ({ ...a.songs[i % 12]!, uri: `spotify:track:rec${i}`, name: `${a.songs[i % 12]!.name} ${i + 1}` })), discographies: [{ ...artist('Sea Band'), imageUrl: covers[3]!, topAlbums: [7, 11, 1].map((i) => `spotify:album:a${i}`), related: ['Low Tide', 'Paper Moons', 'The Northbound Ferry Company', 'Undertow', 'Halogen', 'Glasshouse', 'Soft Machines', 'Winter Coat', 'Avenue', 'Slow Harbour'].map((n, i) => ({ ...artist(n), imageUrl: covers[20 + i]! })), releases: albums.map((a, i) => ({ uri: a.uri, name: a.name, coverUrl: a.coverUrl, kind: (['album', 'single', 'ep', 'single', 'compilation'] as const)[i % 5]!, date: `${2026 - (i % 20)}-05-07`, songs: 12 })) }], playlists: [{ uri: listUri, name: 'In a sea mood', songs: songs(+(q.get('n') ?? 300), listUri, true) as never }] });
for (const a of albums) for (const s of a.songs.filter((_, k) => k % 4 === 1)) void spotify.setLiked(s.uri, true);
for (const s of (await spotify.playlist(listUri)).songs.filter((_, k) => k % 3 === 1)) void spotify.setLiked(s.uri, true);
void spotify.setLiked(albums[1]!.uri, true);
setAlbumOpens(q.get('opens') === 'sleeve' ? 'sleeve' : 'drop');
const cards = Array.from({ length: 60 }, (_, i) => `<div class="acc-card" tabindex="0" data-uri="${i === 9 ? listUri : `spotify:album:a${i}`}"><div class="acc-cover"><img style="width:100%;display:block" src="${covers[i]}"></div><div class="acc-name">${i === 9 ? 'In a sea mood' : `Album ${i}`}</div></div>`).join('');
document.body.innerHTML = `<div style="display:grid;grid-template-columns:minmax(0,1fr) 300px;height:100vh"><div class="Root__main-view" style="position:relative;overflow:hidden"><div class="main-view-container" style="height:100%"><div class="main-view-container__scroll-node" style="height:100%;overflow-y:auto"><div class="acc-page" style="padding:40px 24px"><div class="acc-grid" style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:20px">${cards}</div></div></div></div></div><div></div></div>`;
const dressed = dressCards({ playing: () => [spotify.nowPlaying().track?.album.uri], on: () => !spotify.nowPlaying().paused, pause: () => spotify.togglePlay(), play: (u) => playRecord(spotify, u), round: roundOf });
spotify.onPlayPause(() => dressed.refresh());
spotify.onSongChange(() => dressed.refresh());
startRounds(spotify);
startDrops(spotify);
Object.assign(window, { spotify, open: (i: number) => document.querySelectorAll<HTMLElement>('.acc-card')[i]!.click() });
