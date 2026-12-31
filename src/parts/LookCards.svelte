<!--
  The looks of the room, each with a small window drawn in its own colours (worked out as the room's are): Album (the
  playing cover's), Spotify's, the ready-made ones (lib/themes.ts), those of your own, and one more to make. In Settings → Themes and the first-start setup.
  The room fades over to the one picked.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { behind, coverColours } from '../lib/coverColours';
  import { groundFor, type CoverTone, type Ground } from '../lib/ground';
  import { blendCss } from '../lib/blend';
  import { themeMade, type Design, type OwnTheme } from '../lib/design';
  import { newOwn, useOwn } from '../lib/own.svelte';
  import { changeRoom, groundOfLook, groundOfOwn } from '../lib/room.svelte';
  import { setLook, settings, type Look } from '../lib/settings.svelte';
  import Icon from './Icon.svelte';
  import { sceneOf } from '../lib/scenes';
  import { saysOf } from '../lib/skin';
  import { aboutLook, isPainted, PAINTED_NAMES, PLAIN_NAMES, sideOf, THEMES } from '../lib/themes';

  /** the playing record's cover, for Album's */
  let { cover = null, custom = true, onbuild, options }: { cover?: string | null; custom?: boolean; /** one of your own was begun: to the builder */ onbuild?: () => void; /** the settings of the one that's on, in the row under its card */ options?: Snippet } = $props();

  const as = (l: string): [Look, string, string] => [l as Look, ...(aboutLook(l) as [string, string])];
  /** the themes (most take something from the album, so that parts none of them from the others: the owner's ask; what heads the
   *  cards says what they are), then those that are a colour and no more */
  const GROUPS: [string, [Look, string, string][]][] = [
    ['', ['album', 'glass', 'midnight', ...PAINTED_NAMES.filter((t) => t !== 'midnight')].map(as)],
    ['Plain', ['spotify', ...PLAIN_NAMES].map(as)],
  ];
  const mine = $derived(custom ? settings.own : []);
  /** Album's own colours, whatever the look now: the room its cover gives */
  let album = $state.raw<Ground | null>(null);
  let tone = $state.raw<CoverTone | null>(null);
  /** …and its cover blurred, as that room has it */
  let soft = $state.raw<string | null>(null);
  $effect(() => {
    const url = cover;
    let on = true;
    if (url) void coverColours(url).then((l) => on && ((tone = l?.tone ?? null), (album = groundFor(l?.tone ?? null)), (soft = behind(l, album?.scheme ?? 'dark').blur)), () => {});
    return () => (on = false);
  });
  const ofAlbum = (l: Look) => l === 'album' || l === 'glass';
  /** the window's colours in a look */
  const paintOwn = (o: OwnTheme) => {
    const g = groundOfOwn(o, tone, settings.scheme) ?? groundOfLook('sand', 'dark');
    const how = g?.scheme ?? 'dark';
    const at = o.design.behind;
    const back = at === 'blend' ? blendCss(o.design.blend) : isPainted(at) ? (scenes[`${at} ${how}`] ? `url("${scenes[`${at} ${how}`]}")` : THEMES[at][how].backdrop) : at === 'cover' && o.coverGlow && soft ? `url("${soft}")` : 'linear-gradient(var(--g),var(--g))';
    return `${inks(g)}${round(o.design)}${line(o.design.parts.line, how)}--b:${back}`;
  };
  /** the line its song runs along, cut as it is in it */
  const line = (from: Design['parts']['line'], how: 'light' | 'dark') => {
    const says = saysOf(from, how);
    const [cut, high] = [says.get('--sk-cut'), says.get('--sk-cut-h')];
    return (cut ? `--cut:${cut};` : '') + (high ? `--ch:${high};` : '');
  };
  /** its corners, as they are in it, small */
  const round = (d: Design | null) => (d ? [d.dials.panelRound, d.dials.coverRound].map((n, i) => (n === null ? '' : `--${'pc'[i]}r:${Math.min(12, n / 2.5)}px;`)).join('') : '');
  const inks = (g: Ground | null) => (g ? `--g:${g.ground};--s:${g.surface};--i:${g.ink};--a:${g.accent};` : '');
  const paint = (l: Look) => round(themeMade(l)) + (ofAlbum(l) ? '' : line(l as Design['parts']['line'], side(l))) + inks(ofAlbum(l) ? album : groundOfLook(l, settings.scheme)) + (ofAlbum(l) ? ((l === 'album' ? soft : cover) ? `--b:url("${l === 'album' ? soft : cover}")` : '') : isPainted(l) ? `--b:${scenes[`${l} ${side(l)}`] ? `url("${scenes[`${l} ${side(l)}`]}")` : sideOf(l, settings.scheme)!.backdrop}` : '--b:linear-gradient(var(--g),var(--g))');
  /** a theme's version as Settings has it */
  const side = (l: Look) => sideOf(l, settings.scheme)?.scheme ?? 'dark';

  /** each theme's scene, small: one at a time after the cards are there */
  let scenes = $state<Record<string, string>>({});
  $effect(() => {
    const how = settings.scheme;
    let i = 0;
    let gone = false;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      const of = PAINTED_NAMES[i++];
      if (!of) return;
      const { scheme } = sideOf(of, how)!;
      // (a rest after each, before the next is begun: together they held up the page they're on)
      void sceneOf(of, scheme, 480, 240).then((url) => {
        if (gone) return;
        if (url) scenes[`${of} ${scheme}`] = url;
        t = setTimeout(next, 60);
      });
    };
    t = setTimeout(next, 350);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  });

  let cards = $state<HTMLElement>();
  /** all of them in a row, for the arrows: a look's name, or `own-…` */
  const all = $derived([...GROUPS.flatMap(([, of]) => of.map(([l]) => l)), ...mine.map((o) => o.id)]);
  const now = $derived(settings.look === 'custom' ? settings.ownNow! : settings.look);
  function pick(l: string): void {
    if (l === now) return;
    const at = () => cards?.querySelector(`[data-look="${l}"]`)?.getBoundingClientRect().top ?? 0;
    const before = at();
    changeRoom(() => (mine.some((o) => o.id === l) ? useOwn(l) : setLook(l as Look)));
    // (the settings under the one before are gone from over it: the card stays where it was pressed)
    if (options) void tick().then(() => {
      const box = scrolls(cards);
      if (box) box.scrollTop += at() - before;
      // (as far up as it goes already: they glide there)
      const off = before - at();
      if (Math.abs(off) > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) cards?.animate([{ translate: `0 ${off}px` }, { translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.3,1)' });
    });
  }
  const scrolls = (el: Element | null | undefined): Element | null => {
    for (let up = el?.parentElement; up; up = up.parentElement) if (/auto|scroll/.test(getComputedStyle(up).overflowY)) return up;
    return null;
  };
  /** all of its settings in sight, as they come and as they grow */
  function inSight(node: HTMLElement) {
    const seen = new ResizeObserver(() => {
      // (gliding, it isn't where it's going to be)
      const gliding = cards?.getAnimations?.() ?? [];
      void Promise.allSettled(gliding.map((a) => a.finished)).then(() => node.isConnected && node.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }));
    });
    seen.observe(node);
    return () => seen.disconnect();
  }
  // the arrows between them, as radios go
  function onkeydown(e: KeyboardEvent): void {
    const on = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    if (!on && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = all.indexOf(now);
    pick(all[(i + (on ? 1 : all.length - 1) + all.length) % all.length]!);
    void Promise.resolve().then(() => cards?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }
  const stop = $derived(all.includes(now) ? now : 'album');
</script>

{#snippet card(l: string, name: string, said: string, style: string, clear = false, softly = false)}
  <button type="button" role="radio" class="card" title={said} data-look={l} aria-checked={now === l} tabindex={stop === l ? 0 : -1} onclick={() => pick(l)} {onkeydown}>
    <span class="swatch" class:clear class:soft={softly} {style} aria-hidden="true">
      <span class="list"><i></i><i></i><i></i></span>
      <span class="covers"><i></i><i></i><i></i></span>
      <span class="bar"><i></i></span>
    </span>
    <span class="name">{name}</span>
  </button>
  {#if options && now === l}<div class="options" role="group" aria-label="{name}: settings" {@attach inSight}>{@render options()}</div>{/if}
{/snippet}

<div class="looks" role="radiogroup" aria-label="Look" bind:this={cards}>
  {#each GROUPS as [group, of] (group)}
    <div class="group">
      {#if group}<h5>{group}</h5>{/if}
      <div class="cards">{#each of as [l, name, said] (l)}{@render card(l, name, said, paint(l), l === 'glass', l === 'album')}{/each}</div>
    </div>
  {/each}
  {#if custom}
    <div class="group">
      <h5>Yours</h5>
      <div class="cards">
        {#each mine as o (o.id)}{@render card(o.id, o.name, 'Your theme', paintOwn(o), o.design.parts.panels === 'glass')}{/each}
        <button type="button" class="card" title="Mix parts of any theme" onclick={() => (changeRoom(() => newOwn()), onbuild?.())}>
          <span class="swatch new" aria-hidden="true"><Icon name="plus" size={22} /></span>
          <span class="name">Build your own</span>
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  .looks {
    display: grid;
    gap: 20px;
  }
  h5 {
    margin: 0 0 10px;
    color: var(--set-said, var(--nib-muted));
    font: 600 14px 'Manrope', sans-serif;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--card, 112px), 1fr));
    gap: 14px 12px;
    /* (the settings under a card take a row to themselves, and the cards after it fill the one it's in) */
    grid-auto-flow: dense;
  }
  .options {
    grid-column: 1 / -1;
    display: grid;
    gap: 16px;
    padding: 16px 18px 18px;
    border-radius: var(--sk-row-r, 14px);
    background: var(--nib-glass);
    scroll-margin: 16px;
    animation: come 0.22s ease-out;
  }
  @keyframes come {
    from {
      opacity: 0;
      translate: 0 -6px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .options {
      animation: none;
    }
  }
  .card {
    display: grid;
    gap: 7px;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--set-said, var(--nib-muted));
    font: 600 14.5px/1.3 'Manrope', sans-serif;
    text-align: center;
    cursor: pointer;
  }
  .card:hover,
  .card[aria-checked='true'] {
    color: var(--nib-ink);
  }
  .card:hover .swatch {
    translate: 0 -2px;
  }
  .card[aria-checked='true'] .swatch {
    outline-color: var(--nib-brass);
  }
  .card:focus-visible {
    outline: none;
  }
  .card:focus-visible .swatch {
    outline-color: var(--nib-ink);
  }
  .name {
    max-width: 100%;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
    padding: 0 2px;
  }
  /* a small window: the library, three covers, the bar with a song under way */
  .swatch {
    --g: var(--nib-room, var(--nib-panel));
    --s: var(--nib-panel);
    --i: var(--nib-ink);
    --a: var(--nib-brass);
    position: relative;
    display: grid;
    grid-template: minmax(0, 1fr) 14px / 24% minmax(0, 1fr);
    gap: 4px;
    width: 100%;
    height: var(--swatch, 76px);
    /* (a third of what's drawn while the builder below is used: not while it's scrolled out of sight) */
    content-visibility: auto;
    padding: 6px;
    box-sizing: border-box;
    border-radius: 11px;
    overflow: hidden;
    outline: 2px solid transparent;
    outline-offset: 2px;
    transition:
      translate 0.18s ease-out,
      outline-color 0.15s;
    background:
      linear-gradient(color-mix(in srgb, var(--g) 45%, transparent), color-mix(in srgb, var(--g) 45%, transparent)),
      var(--b, linear-gradient(120deg, var(--nib-amb), var(--g))) center / cover no-repeat,
      var(--g);
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  /* (Nibify's cover blurred, as the room has it; Liquid Glass's as it is, under clear panes) */
  .swatch.soft {
    background: var(--b, linear-gradient(120deg, var(--nib-amb), var(--g))) center / cover no-repeat, var(--g);
  }
  .swatch > span {
    position: relative;
  }
  .swatch.clear {
    background:
      linear-gradient(color-mix(in srgb, var(--g) 8%, transparent), color-mix(in srgb, var(--g) 8%, transparent)),
      var(--b, linear-gradient(120deg, var(--nib-amb), var(--g))) center / cover no-repeat,
      var(--g);
  }
  .swatch.clear > span {
    background: color-mix(in srgb, var(--g) 34%, transparent);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
  }
  .swatch.clear > .covers {
    padding: 0 4px;
    border-radius: var(--pr, 5px);
  }
  .swatch.new {
    display: grid;
    grid-template: none;
    place-items: center;
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  .list,
  .bar {
    display: flex;
    border-radius: var(--pr, 5px);
    background: color-mix(in srgb, var(--s) 74%, transparent);
  }
  .list {
    flex-direction: column;
    gap: 5px;
    padding: 7px 5px;
  }
  .list i {
    height: 3px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--i) 34%, transparent);
  }
  .list i:nth-child(1) {
    background: var(--i);
  }
  .list i:nth-child(even) {
    width: 68%;
  }
  .covers {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
    align-content: center;
  }
  .covers i {
    aspect-ratio: 1;
    border-radius: var(--cr, 3px);
    background: color-mix(in srgb, var(--i) 20%, transparent);
  }
  .covers i:nth-child(1) {
    background: var(--a);
  }
  .bar {
    grid-column: 1 / -1;
    align-items: center;
    padding: 0 6px;
  }
  .bar i {
    flex: 1;
    height: var(--ch, 2px);
    border-radius: min(var(--ch, 2px), 2px);
    mask: var(--cut, none);
    background: linear-gradient(90deg, var(--a) 42%, color-mix(in srgb, var(--i) 24%, transparent) 0);
  }
</style>
