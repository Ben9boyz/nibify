// Option-right-click inside Spotify's page in the sleeve copies a report of how the page is built at its top: where
// Spotify's top bar, its play button and the page's name are, and what hides any of them (no opacity, no display,
// clipped, or something drawn over them). Spotify's page changes from version to version, and the sleeve dresses it
// from outside, so this is how a look that's off on the owner's Spotify gets fixed from what's really there. Spotify's
// own names (classes, test ids, labels) only, and the page's title; nothing else of the owner's.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { pageReadNow } from './room.svelte';
import { headerImage } from './sleeve';

const REPORT_BUILD = 2;

export const nameOf = (el: Element): string => {
  const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3) : [];
  const id = el.getAttribute('data-testid');
  const label = el.getAttribute('aria-label');
  return `${el.tagName.toLowerCase()}${cls.map((c) => `.${c}`).join('')}${id ? `[testid=${id}]` : ''}${label ? `[label=${label.slice(0, 30)}]` : ''}`;
};

export const boxOf = (el: Element): string => {
  const r = el.getBoundingClientRect();
  return `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`;
};

/** what about `el` or its parents keeps it from being seen */
function hiddenBy(el: Element, main: Element): string[] {
  const out: string[] = [];
  const r = el.getBoundingClientRect();
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
    const s = getComputedStyle(n);
    const why = [
      s.display === 'none' && 'display:none',
      s.visibility !== 'visible' && `visibility:${s.visibility}`,
      parseFloat(s.opacity) < 1 && `opacity:${s.opacity}`,
      s.transform !== 'none' && n !== el && /matrix\(0|scale\(0/.test(s.transform) && `transform:${s.transform}`,
    ].filter(Boolean);
    if (n !== el && s.overflow !== 'visible') {
      const c = n.getBoundingClientRect();
      if (r.bottom <= c.top || r.top >= c.bottom || r.right <= c.left || r.left >= c.right) why.push(`clipped by overflow:${s.overflow}`);
    }
    if (why.length) out.push(`${nameOf(n)} ${why.join(' ')}`);
    if (n === main) break;
  }
  // (something drawn over its middle)
  if (r.width && r.height) {
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (top && top !== el && !el.contains(top)) out.push(`covered by ${nameOf(top)} < ${top.parentElement ? nameOf(top.parentElement) : ''}`);
  }
  return out;
}

export function pageReport(spotify: SpotifyAdapter): string {
  const out: string[] = [`nibify page report ${REPORT_BUILD} · spotify ${spotify.version()} · ${location.pathname.split('/').slice(0, 2).join('/')}`];
  const main = document.querySelector('.Root__main-view');
  if (!main) return out.concat('no main view').join('\n');
  const page = [...main.querySelectorAll('.main-view-container')].find((c) => !c.closest('.nib-home-under, .nib-page-still'));
  out.push(`main ${boxOf(main)} · page ${page ? boxOf(page) : 'none'} · body ${document.body.className}`);
  // the main view's own children (where Spotify's top bar used to be), two levels down
  out.push('main view:');
  for (const c of main.children) {
    out.push(`  ${nameOf(c)} ${boxOf(c)} ${getComputedStyle(c).position}`);
    for (const g of [...c.children].slice(0, 6)) out.push(`    ${nameOf(g)} ${boxOf(g)} ${getComputedStyle(g).position}`);
  }
  // what's stuck at the top as you scroll: sticky, fixed or absolute things in the top 160 px of the page
  const pageTop = (page ?? main).getBoundingClientRect().top;
  out.push('stuck at the top:');
  let n = 0;
  for (const el of main.querySelectorAll('*')) {
    if (el.closest('.nib-home-under, .nib-page-still') || n > 25) continue;
    const s = getComputedStyle(el);
    if (!/sticky|fixed|absolute/.test(s.position)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 20 || r.top > pageTop + 160 || r.bottom < pageTop) continue;
    n++;
    out.push(`  ${s.position} ${nameOf(el)} ${boxOf(el)} op ${s.opacity} z ${s.zIndex} < ${el.parentElement ? nameOf(el.parentElement) : ''}`);
  }
  // Spotify's play buttons, and why each can't be seen
  out.push('play buttons:');
  const plays = [...main.querySelectorAll('button, [role="button"]')].filter((b) => !b.closest('.nib-home-under, .nib-page-still') && /play|spill|lecture/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('data-testid') ?? ''} ${typeof b.className === 'string' ? b.className : ''}`));
  for (const b of plays.slice(0, 8)) {
    const parents: string[] = [];
    for (let p = b.parentElement, i = 0; p && p !== main && i < 6; p = p.parentElement, i++) parents.push(nameOf(p));
    out.push(`  ${nameOf(b)} ${boxOf(b)} · ${parents.join(' < ')}`);
    for (const why of hiddenBy(b, main)) out.push(`      hidden: ${why}`);
  }
  // the page's name, wherever Spotify shows it (its header, and the top bar's copy as you scroll)
  const title = page?.querySelector('h1')?.textContent?.trim();
  if (title) {
    out.push(`name "${title.slice(0, 40)}":`);
    const named = [...main.querySelectorAll('h1, h2, span, div, a')].filter((e) => !e.closest('.nib-home-under, .nib-page-still') && e.children.length === 0 && e.textContent?.trim() === title);
    for (const e of named.slice(0, 6)) {
      out.push(`  ${nameOf(e)} ${boxOf(e)} < ${e.parentElement ? nameOf(e.parentElement) : ''}`);
      for (const why of hiddenBy(e, main)) out.push(`      hidden: ${why}`);
    }
  }
  out.push(...ownPage(spotify, main as HTMLElement, page ?? null));
  // what's seen across the sleeve's top, left to right
  const top = (page ?? main).getBoundingClientRect();
  out.push('seen across the top:');
  for (const fx of [0.05, 0.2, 0.5, 0.8, 0.95]) {
    for (const dy of [24, 64]) {
      const at = document.elementFromPoint(top.left + top.width * fx, top.top + dy);
      out.push(`  ${Math.round(fx * 100)}% +${dy}: ${at ? nameOf(at) : '-'} < ${at?.parentElement ? nameOf(at.parentElement) : ''}`);
    }
  }
  return out.join('\n').slice(0, 12000);
}

const hostOf = (url: string | null): string => {
  if (!url) return 'none';
  // (a spotify: address says only which kind it is)
  if (url.startsWith('spotify:')) return url.split(':').slice(0, 2).join(':');
  try {
    return new URL(url).host || url.split(':')[0]!;
  } catch {
    return url.split(':')[0]!;
  }
};

/** An album's, a playlist's or an artist's page in its own picture: where the picture came from (its host, no path),
 *  whether it could be read, whether the page got its blur, how far it's scrolled, and what could be the artist's
 *  photo standing at the top, with how see-through each is. */
function ownPage(spotify: SpotifyAdapter, main: HTMLElement, page: Element | null): string[] {
  const [, kind, id] = spotify.location().match(/^\/(album|playlist|artist)\/([^/?#]+)/) ?? [];
  if (!kind) return [];
  const read = pageReadNow(`spotify:${kind}:${id}`);
  const style = page instanceof HTMLElement ? page.style : null;
  const out = [
    'own picture:',
    `  kind ${kind} · marked ${main.dataset.nibOwn ?? 'no'} · scrolled ${main.style.getPropertyValue('--nib-scrolled') || 'unset'}`,
    `  header picture ${hostOf(headerImage())} · read ${read ? `${read.host} ${read.read}` : 'never tried'}`,
    `  page ${page ? `nib-page ${(page as HTMLElement).dataset.nibPage ?? 'no'} · blur ${style?.getPropertyValue('--nib-page-cover') ? 'yes' : 'no'} · background ${getComputedStyle(page).backgroundImage.replace(/url\([^)]*\)/g, 'url(…)').slice(0, 160)}` : 'none'}`,
  ];
  // what scrolls in the main view, and how far
  out.push('  scrolled:');
  for (const el of main.querySelectorAll<HTMLElement>('*')) {
    if (el.scrollHeight > el.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(el).overflowY)) out.push(`    ${nameOf(el)} top ${Math.round(el.scrollTop)} of ${el.scrollHeight - el.clientHeight}`);
  }
  // anything showing a picture across the top: the artist's photo is one of them
  out.push('  pictures at the top:');
  let n = 0;
  const top = main.getBoundingClientRect().top;
  for (const el of main.querySelectorAll<HTMLElement>('*')) {
    if (n > 12 || el.closest('.nib-home-under, .nib-page-still, .nib-page-sleeve')) continue;
    const s = getComputedStyle(el);
    const pic = el.tagName === 'IMG' || /url\(/.test(s.backgroundImage);
    const r = el.getBoundingClientRect();
    if (!pic || r.width < 300 || r.height < 120 || r.top > top + 200) continue;
    n++;
    const parents: string[] = [];
    for (let p = el.parentElement, i = 0; p && p !== main && i < 4; p = p.parentElement, i++) parents.push(`${nameOf(p)} op ${getComputedStyle(p).opacity}`);
    out.push(`    ${nameOf(el)} ${boxOf(el)} ${s.position} op ${s.opacity} mask ${s.maskImage && s.maskImage !== 'none' ? 'yes' : 'no'} · ${parents.join(' < ')}`);
  }
  return out;
}

export function toast(text: string): void {
  const t = document.createElement('div');
  t.textContent = text;
  Object.assign(t.style, { position: 'fixed', left: '50%', bottom: '96px', transform: 'translateX(-50%)', zIndex: '2147483647', background: '#f3d27a', color: '#1a1410', font: '600 14px/1.4 system-ui, sans-serif', padding: '12px 18px', borderRadius: '10px', boxShadow: '0 12px 30px rgba(0,0,0,.45)', maxWidth: '80vw', pointerEvents: 'none' });
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 8000);
}

/** Option-right-click in Spotify's page in the sleeve, or on an album's, a playlist's or an artist's page anywhere
 *  (not on a cover, which has its own menu report), copies the page report. */
export function startPageReport(spotify: SpotifyAdapter): Unsubscribe {
  const on = (e: MouseEvent) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!e.altKey || !el?.closest('.Root__main-view') || el.closest('[data-uri]')) return;
    if (!document.body.classList.contains('nib-sleeve') && !el.closest('.Root__main-view[data-nib-own]')) return;
    const text = pageReport(spotify);
    spotify.copy(text).then(
      () => toast('nibify: page report copied — paste it to Claude (⌘V).'),
      () => {
        console.warn(text);
        toast("nibify: the page report couldn't be copied. It's in the console (DevTools).");
      },
    );
  };
  addEventListener('contextmenu', on, true);
  return () => removeEventListener('contextmenu', on, true);
}
