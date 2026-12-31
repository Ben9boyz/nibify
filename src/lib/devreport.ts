// While nibify is being made: Settings → Help → Copy a report copies Spotify's whole window as it is now, to
// paste to Claude, so a look that's off can be fixed from what's really there without knowing which Option-click
// report covers it. The page report (pagereport.ts) first, then each part of the window as a tree: its names (classes,
// test ids, labels), where it lies, what hides it, and the first words of its own text. Long lists show their first
// two and how many more; icons' drawings are left out. Spotify's right panel is in it too, even while the sidebar
// hides it. Pictures by their host only.
import { drawnBy } from './drawnBy';
import { narrowReport } from './narrow';
import { canvasReport } from './canvases';
import { videoReport } from './restVideo';
import { searchDropReport } from './searchDrop';
import { seekTimeReport } from './seekTime';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { gradedWhere } from './gradeAside';
import { homeRows } from './legible';
import { scenesWhere } from './scenes';
import { drawnWhere } from './pressAside';
import { textTurned } from './textTurn';
import { colourReport } from './coverColours';
import { freezes } from './freezes';
import { menuReport } from './menu';
import { songTimes } from './songTimes';
import { outReport } from './outOfPlaylist';
import { undoReport } from './undo';
import { suggestReport } from './suggest';
import { coverReport, editReport } from './bigCover';
import { stepsReport } from '../twod/steps';
import { topBarReport } from '../topBar';
import { boxOf, nameOf, pageReport, toast } from './pagereport';
import { refused } from './say';
import { keysReport } from './onTop';
import { blurNow, settings } from './settings.svelte';
import { mirrorReport } from './canvasMirror';
import { modesReport } from './modes';
import { closingReport, filmReport } from './film';
import { nibenReport } from './niben.svelte';
import { updateReport } from './update.svelte';
import { danceReport } from './dance';
import { roundsReport } from './round';

const REPORT_BUILD = 19;
/** what the last drag in the window carried (its kinds, and the first words of each), heard while nibify runs */
let lastDrag = '(none yet)';
/** the 2D view's own word on it (vendor accueil's nibDrag) */
function pinned(): string {
  const d = (globalThis as { nibDrag?: Record<string, unknown> }).nibDrag;
  if (!d) return '(the 2D view has not been opened)';
  return Object.entries(d).map(([k, v]) => `${k} ${String(v).slice(0, 60)}`).join(' · ') || '(none yet)';
}
/** The 2D view's covers: how many of each kind and size are loaded, and how large they're shown (a kind is the start of a
 *  picture's address, the same for everyone's; which picture it is isn't said). */
export function coversLoaded(): string {
  const kinds = new Map<string, number>();
  for (const img of document.querySelectorAll<HTMLImageElement>('.acc-tile-img img, .acc-cover img')) {
    const from = img.currentSrc || img.src;
    const kind = /(ab67[0-9a-f]{12})[0-9a-f]{24}/i.exec(from)?.[1] ?? /mosaic[.:](?:scdn\.co\/(\d+))?/i.exec(from)?.[0] ?? 'other';
    const how = !img.naturalWidth ? 'not loaded' : img.srcset ? 'the size for it' : `${img.naturalWidth} px`;
    const line = `${kind} ${how}, shown at ${Math.round(img.clientWidth / 10) * 10}`;
    kinds.set(line, (kinds.get(line) ?? 0) + 1);
  }
  return [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${n} × ${k}`).join(' | ') || 'none here';
}

/** How full Spotify's storage is (when it's full, pins and settings stop being saved without a word), and what of
 *  nibify's takes the most. Of the rest only the size: Spotify's names for things can hold who you are. */
export function savedHere(store: Storage = localStorage): string {
  try {
    let all = 0;
    const ours: [string, number][] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)!;
      const size = key.length + (store.getItem(key)?.length ?? 0);
      all += size;
      const name = /(?:accueil|nibify):[a-z-]+/i.exec(key)?.[0];
      if (name) ours.push([name, size]);
    }
    const kb = (n: number) => `${Math.ceil(n / 1000)} thousand`;
    const most = ours.sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} ${kb(n)}`);
    return `${kb(all)} letters of about 5,000 thousand; nibify's ${kb(ours.reduce((n, [, x]) => n + x, 0))}${most.length ? ` (${most.join(', ')})` : ''}`;
  } catch (e) {
    return `can't be read (${String(e).slice(0, 60)})`;
  }
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE']);
/** after this many alike in a row, the rest are counted */
const ALIKE = 2;

const hostOf = (url: string) => {
  try {
    return new URL(url).host || url.split(':')[0];
  } catch {
    return url.split(':')[0];
  }
};

function lineOf(el: Element): string {
  const s = getComputedStyle(el);
  const flags = [
    s.display === 'none' && 'none',
    s.visibility === 'hidden' && 'hidden',
    parseFloat(s.opacity) < 1 && `op ${s.opacity}`,
    s.position !== 'static' && s.position,
    s.backgroundColor && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor) && `bg ${s.backgroundColor}`,
    /url\(/.test(s.backgroundImage) && `bg-image ${hostOf(s.backgroundImage.match(/url\(["']?([^"')]+)/)?.[1] ?? '')}`,
    el.tagName === 'IMG' && `img ${hostOf((el as HTMLImageElement).currentSrc || el.getAttribute('src') || '')}`,
    s.backdropFilter && s.backdropFilter !== 'none' && 'backdrop',
    // (an icon's colour, which Spotify's accent may be in)
    el.tagName.toLowerCase() === 'svg' && `fill ${s.fill} colour ${s.color}`,
  ].filter(Boolean);
  const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent!.trim()).join(' ').trim();
  return `${nameOf(el)} ${boxOf(el)}${flags.length ? ` · ${flags.join(' ')}` : ''}${own ? ` "${own.slice(0, 30)}"` : ''}`;
}

const kindOf = (el: Element) => `${el.tagName.toLowerCase()}${typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).map((c) => `.${c}`).join('') : ''}`;

/** A part of the window and everything in it, `depth` levels down, as indented lines. */
export function treeOf(root: Element, { depth }: { depth: number }): string[] {
  const out: string[] = [];
  const walk = (el: Element, d: number) => {
    out.push(`${'  '.repeat(d)}${lineOf(el)}`);
    if (d >= depth || el.tagName.toLowerCase() === 'svg') return;
    const kids = [...el.children].filter((c) => !SKIP.has(c.tagName));
    for (let i = 0; i < kids.length; ) {
      const kind = kindOf(kids[i]!);
      let j = i;
      while (j < kids.length && kindOf(kids[j]!) === kind) j++;
      for (const k of kids.slice(i, Math.min(j, i + ALIKE))) walk(k, d + 1);
      if (j - i > ALIKE) out.push(`${'  '.repeat(d + 1)}+${j - i - ALIKE} more like ${kind}`);
      i = j;
    }
  };
  walk(root, 0);
  return out;
}

const BUDGET = 60000;

/** what this Spotify hasn't got of what nibify asks of it, and how its queue reads */
function needs(spotify: SpotifyAdapter): string[] {
  try {
    const { missing, queue } = spotify.needsReport();
    return [`missing in this Spotify: ${missing.join(' | ') || 'nothing'}`, `queue: ${queue}`];
  } catch (e) {
    return [`missing in this Spotify: (failed: ${String(e).slice(0, 120)})`];
  }
}

/** The Report without whose it is: a profile's id (in what plays from it), and the name on the profile button. */
export function nameless(text: string): string {
  const out = text.replace(/(spotify:user:|\/user\/)[^\s:/"'?|,)\]]+/g, '$1…');
  const name = document.querySelector('.nib-top-me')?.getAttribute('aria-label')?.trim();
  return name && name.length > 2 && !/^(profile|account|profil)$/i.test(name) ? out.replaceAll(name, '(profile)') : out;
}

export function wholeReport(spotify: SpotifyAdapter): string {
  const parts: [string, string[]][] = [];
  const at = (title: string, sel: string, depth: number) => {
    try {
      const el = document.querySelector(sel);
      parts.push([title, el ? treeOf(el, { depth }) : ['(not there)']]);
    } catch (e) {
      parts.push([title, [`(failed: ${String(e).slice(0, 120)})`]]);
    }
  };
  const right = document.querySelector('.Root__right-sidebar');
  const spotifys = right ? [...right.children].filter((c) => c.id !== 'nibify-sidebar') : [];
  const head = [
    `nibify whole report ${REPORT_BUILD} · nibify ${__NIB_VERSION__} (${__NIB_BUILD__}) · spotify ${spotify.version()} · at ${spotify.location().split('/').slice(0, 2).join('/')} · window ${innerWidth}×${innerHeight}`,
    `drawn by: ${drawnBy()} · ${devicePixelRatio} screen pixels to one · ${navigator.hardwareConcurrency} processor threads`,
    `body ${document.body.className}`,
    `columns ${(() => {
      const top = document.querySelector('.Root__top-container');
      return top ? getComputedStyle(top).gridTemplateColumns : '(no .Root__top-container)';
    })()}`,
    `library filter chips: ${[...document.querySelectorAll(':is(.main-yourLibraryX-filterArea, .main-yourLibraryX-libraryContainer > div:first-child > :not(header)) [aria-label]')]
      .filter((c) => c.className.toString().includes('chip'))
      .map((c) => `${c.getAttribute('aria-label')} role=${c.getAttribute('role')} ${['aria-checked', 'aria-pressed', 'aria-selected'].map((a) => `${a}=${c.getAttribute(a)}`).join(' ')}`)
      .join(' | ') || '(none)'}`,
    // (the library's first cards or rows: what Spotify calls each, by the addresses in its ids and links)
    `library items: ${[...document.querySelectorAll('.main-yourLibraryX-libraryRootlist li')]
      .slice(0, 8)
      .map((li, i) => {
        const said = [li, ...li.querySelectorAll('[id], [aria-labelledby], a[href]')]
          .flatMap((e) => [e.id, e.getAttribute('aria-labelledby'), e.getAttribute('href')])
          .filter((v): v is string => !!v && /spotify:|^\//.test(v));
        // (Spotify's own pictures, Liked Songs' and the like, in full; a cover's by its host only)
        for (const img of li.querySelectorAll('img')) {
          const src = img.currentSrc || img.getAttribute('src') || '';
          said.push(/^https:\/\/misc\.scdn\.co\//.test(src) ? `img ${src.replace(/^https:\/\//, '')}` : `img ${hostOf(src)}`);
        }
        for (const b of li.querySelectorAll('button[aria-label]')) said.push(`"${b.getAttribute('aria-label')}"`);
        return `${i + 1}: ${[...new Set(said)].slice(0, 5).join(' ') || '(no address)'}${getComputedStyle(li).display === 'none' ? ' (hidden)' : ''}`;
      })
      .join(' | ') || '(none)'}`,
    // (inside a folder, Go back lay 30px left of where it should: what moves it, from it up to the header)
    `library Go back: ${(() => {
      const back = document.querySelector(".Root__nav-bar button[aria-label='Go back'], #Desktop_LeftSidebar_Id button[aria-label='Go back']");
      if (!back) return '(not there)';
      const chain: string[] = [];
      for (let el: Element | null = back; el && !el.matches('.main-yourLibraryX-header, .Root__nav-bar'); el = el.parentElement) {
        const c = getComputedStyle(el);
        const moves = [
          c.position !== 'static' && c.position,
          ['left', 'right', 'margin-left', 'margin-right', 'padding-left'].map((k) => [k, c.getPropertyValue(k)] as const).filter(([, v]) => v && v !== 'auto' && v !== '0px').map(([k, v]) => `${k} ${v}`).join(' '),
          c.transform && c.transform !== 'none' && `transform ${c.transform}`,
          c.getPropertyValue('translate') && c.getPropertyValue('translate') !== 'none' && `translate ${c.getPropertyValue('translate')}`,
        ].filter(Boolean);
        chain.push(`${nameOf(el)} ${boxOf(el)}${moves.length ? ` · ${moves.join(' ')}` : ''}`);
      }
      return chain.join(' < ');
    })()}`,
    // (Spotify's library search: whether its box draws the field while closed, for the bar it is made into)
    `library search: ${(() => {
      const box = document.querySelector('.main-yourLibraryX-rootListHeader .x-filterBox-filterInputContainer, .main-yourLibraryX-libraryFilter [class*="filterBox"]');
      if (!box) return '(not there)';
      const input = box.querySelector('input');
      const s = input ? getComputedStyle(input) : null;
      return `${nameOf(box)} ${boxOf(box)} · ${[...box.children].map((c) => `${nameOf(c)} ${boxOf(c)}`).join(' | ')}${s ? ` · input width ${s.width} op ${s.opacity} vis ${s.visibility} display ${s.display}` : ' · no input'}`;
    })()}`,
    // (what Spotify puts in a drag, an album's above all, for dropping on nibify's library)
    `last drag: ${lastDrag}`,
    // (and how nibify's pins took it: seen though Spotify kept the event, where the places showed, where it was let go)
    `last drag, to pin: ${pinned()}`,
    `last undo: ${undoReport()}`,
    `Edit details: ${editReport()}`,
    `last cover shown large: ${coverReport()}`,
    `the top bar's buttons: ${topBarReport()}`,
    `Spotify's Back and Forward over an open record: ${stepsReport()}`,
    `last songs out of a playlist, or moved in it: ${outReport()}`,
    // (which of Spotify's menus it was, how long it took, and whether a song could be taken out by it)
    `right-clicks, oldest first (menu there/drawn): ${menuReport()}`,
    `song changes, oldest first: ${songTimes()}`,
    `text to the new room: ${textTurned()}`,
    `the window stood still:\n  ${freezes()}`,
    `canvas video: ${videoReport()}`,
    `the room's colours said on Spotify's pages: ${narrowReport()}`,
    `after a Canvas went: ${canvasReport()}`,
    `Spotify's own time over the song's line: ${seekTimeReport()}`,
    `what last dropped down under the search: ${searchDropReport()}`,
    // (whether the song pressed is the one that started, though its place in the playlist was remembered)
    `last song pressed: ${spotify.playedReport().pressed}`,
    `last playlist read: ${spotify.playedReport().read}`,
    `last play counts: ${spotify.playedReport().streams}`,
    `last record suggested in full screen: ${suggestReport()}`,
    `last songs recommended: ${spotify.playedReport().recommended}`,
    // (compact's own check of Spotify, ten seconds after it starts: its banner is taken out)
    `the 2D view misses in Spotify: ${(window as { AccueilCore?: { missing?: string[] } }).AccueilCore?.missing?.join(', ') || 'nothing'}`,
    // (its lines, so it can be drawn as Spotify's before the DJ has been on)
    `Spotify's DJ picture: ${spotify.stored('nibify:dj-icon') ?? 'not seen yet'}`,
    `Canvas in full screen: ${settings.fullCanvas}; ${mirrorReport()}`,
    `shuffle and repeat: ${modesReport(spotify.nowPlaying())}`,
    // (what the look is set to: "these as the default" couldn't be told from a report)
    `the look: ${settings.look}, ${settings.scheme}, blur ${blurNow()}, cover behind ${settings.coverGlow ? settings.coverStrength : 'no'}, an open record in ${settings.openedOwn ? 'its own' : 'the playing one’s'} colours; turntable: press ${settings.press}, label ${settings.labelStyle}, glow ${settings.recordGlow}, arm ${settings.arm} ${settings.armShape}, deck ${settings.deckTheme ? 'the theme’s, else ' : ''}${settings.deck}, sleeve ${settings.sleeveOver ? 'over' : 'beside'}`,
    `Live background: ${danceReport()}`,
    `lines round covers: ${roundsReport()}`,
    `Music video in full screen: ${filmReport()}`,
    `updates: ${updateReport()}`,
    `niben.no: ${nibenReport()}`,
    `the turntable closed over Spotify's big view: ${closingReport()}`,
    `keys last pressed: ${keysReport()}`,
    ...needs(spotify),
    `covers that wouldn't load: ${document.querySelectorAll('img[data-nib-failed]').length}`,
    // (a record's own colours, taken out: its cover has to be readable, not only shown)
    `last cover's colours: ${colourReport()}`,
    `covers in the 2D view: ${coversLoaded()}`,
    `refused: ${refused.map((r) => `${Math.round((Date.now() - r.at) / 1000)} s ago, ${r.what}: ${r.why}`).join(' | ') || 'nothing'}`,
    // (a mood's or style's ▶ in the 2D view: did Spotify take the songs given?)
    `last mix: ${JSON.stringify((window as unknown as { nibLastMix?: unknown }).nibLastMix) ?? 'none'}`,
    `records drawn: ${drawnWhere()}`,
    `covers toned: ${gradedWhere()}`,
    `themes' scenes painted: ${scenesWhere()}`,
    `rows of Spotify's Home: ${homeRows()}`,
    `saved on this computer: ${savedHere()}`,
    `Spotify's own right panel: ${right ? `${spotifys.length} part(s) of its own, ${spotifys.filter((c) => c.querySelector('*')).length} drawn` : 'not there'}`,
  ];
  try {
    parts.push(['page', document.querySelector('.Root__main-view') ? pageReport(spotify).split('\n') : ['(no page)']]);
  } catch (e) {
    parts.push(['page', [`(failed: ${String(e).slice(0, 120)})`]]);
  }
  // (Spotify's own Now playing panel lies deep: what's in it, even while the sidebar hides it)
  at("Spotify's right panel (and the sidebar)", '.Root__right-sidebar', 20);
  // (Spotify's library on the left, #15: shown or not)
  at('the library', '#Desktop_LeftSidebar_Id, .Root__nav-bar', 18);
  at('the top bar', '.Root__top-bar, .main-globalNav-searchSection', 6);
  at('the page', '.Root__main-view', 14);
  at('the bottom bar', ".Root__now-playing-bar, footer[data-testid='now-playing-bar']", 14);
  // (what Spotify lays at the end of <body>: pop-ups, menus, tooltips)
  const loose = [...document.body.children].filter((c) => !SKIP.has(c.tagName) && !c.matches('#main, .Root, #nibify-dev-report') && !c.querySelector('.Root'));
  parts.push(['laid over the window', loose.flatMap((c) => treeOf(c, { depth: 6 }))]);
  let text = head.join('\n');
  for (const [title, lines] of parts) {
    const chunk = `\n\n== ${title} ==\n${lines.join('\n')}`;
    // (each part cut, rather than the last ones lost)
    text += chunk.length > BUDGET / 3 ? `${chunk.slice(0, BUDGET / 3)}\n… (cut)` : chunk;
  }
  return nameless(text).slice(0, BUDGET);
}

/** The Report, behind a button Settings → Help presses. */
export function startWholeReport(spotify: SpotifyAdapter): Unsubscribe {
  const b = document.createElement('button');
  b.id = 'nibify-dev-report';
  b.type = 'button';
  b.textContent = 'Report';
  // (never seen: Settings → Help presses it, once the panel is out of the way)
  b.hidden = true;
  b.addEventListener('click', () => {
    const text = wholeReport(spotify);
    spotify.copy(text).then(
      () => toast(`nibify: whole report copied (${Math.round(text.length / 1000)}k) — paste it to Claude (Ctrl+V).`),
      () => {
        console.warn(text);
        toast("nibify: the report couldn't be copied. It's in the console (DevTools).");
      },
    );
  });
  document.body.appendChild(b);
  // (heard on the window, after Spotify's own handlers have filled the drag; its data can be read only now)
  const dragged = (e: DragEvent) => {
    const dt = e.dataTransfer;
    if (!dt) return;
    lastDrag = [...dt.types].map((t) => `${t}="${(t === 'Files' ? '' : dt.getData(t)).replace(/\s+/g, ' ').slice(0, 160)}"`).join(' ') || '(nothing in it)';
  };
  window.addEventListener('dragstart', dragged);
  return () => {
    b.remove();
    window.removeEventListener('dragstart', dragged);
  };
}
