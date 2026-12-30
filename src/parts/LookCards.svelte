<!--
  The looks of the room, each with a small window drawn in its own colours (worked out as the room's are): Album (the
  playing cover's), Spotify's, the ready-made ones (lib/themes.ts), those of your own, and one more to make. In Settings → Colours and the first-start setup.
  The room fades over to the one picked.
-->
<script lang="ts">
  import { behind, coverColours } from '../lib/coverColours';
  import { groundFor, type CoverTone, type Ground } from '../lib/ground';
  import { blendCss } from '../lib/blend';
  import type { OwnTheme } from '../lib/design';
  import { newOwn, useOwn } from '../lib/own.svelte';
  import { changeRoom, groundOfLook, groundOfOwn } from '../lib/room.svelte';
  import { setLook, settings, type Look } from '../lib/settings.svelte';
  import Icon from './Icon.svelte';
  import { sceneOf } from '../lib/scenes';
  import { isPainted, PAINTED_NAMES, sideOf, THEME_NAMES, THEMES } from '../lib/themes';

  /** the playing record's cover, for Album's */
  let { cover = null, custom = true, onbuild }: { cover?: string | null; custom?: boolean; /** one of your own was begun, or pressed: what it's made of is to be shown */ onbuild?: () => void } = $props();

  const CARDS = $derived<[Look, string, string][]>([
    ['album', 'Nibify', 'Follows the album playing'],
    ['glass', 'Liquid Glass', 'Clear glass over the art'],
    ['spotify', 'Spotify', 'Spotify’s black and green'],
    ...THEME_NAMES.map((t) => [t, THEMES[t].name, THEMES[t].said] as [Look, string, string]),
  ]);
  /** (yours first: they're the ones looked for) */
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
    return `${inks(g)}--b:${back}`;
  };
  const inks = (g: Ground | null) => (g ? `--g:${g.ground};--s:${g.surface};--i:${g.ink};--a:${g.accent};` : '');
  const paint = (l: Look) => inks(ofAlbum(l) ? album : groundOfLook(l, settings.scheme)) + (ofAlbum(l) ? ((l === 'album' ? soft : cover) ? `--b:url("${l === 'album' ? soft : cover}")` : '') : isPainted(l) ? `--b:${scenes[`${l} ${side(l)}`] ? `url("${scenes[`${l} ${side(l)}`]}")` : sideOf(l, settings.scheme)!.backdrop}` : '--b:linear-gradient(var(--g),var(--g))');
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
  const all = $derived([...mine.map((o) => o.id), ...CARDS.map(([l]) => l)]);
  const now = $derived(settings.look === 'custom' ? settings.ownNow! : settings.look);
  const pick = (l: string) => l !== now && changeRoom(() => (mine.some((o) => o.id === l) ? useOwn(l) : setLook(l as Look)));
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
  <button type="button" role="radio" class="card" aria-checked={now === l} tabindex={stop === l ? 0 : -1} onclick={() => (pick(l), l.startsWith('own-') && onbuild?.())} {onkeydown}>
    <span class="swatch" class:clear class:soft={softly} {style} aria-hidden="true">
      <span class="list"><i></i><i></i><i></i><i></i></span>
      <span class="covers"><i></i><i></i><i></i></span>
      <span class="bar"><i></i></span>
    </span>
    <span class="name">{name}</span>
    <small>{said}</small>
  </button>
{/snippet}

<div class="cards" role="radiogroup" aria-label="Look" bind:this={cards}>
  {#each mine as o (o.id)}{@render card(o.id, o.name, 'Your theme', paintOwn(o), o.design.parts.panels === 'glass')}{/each}
  {#if custom}
    <button type="button" class="card" onclick={() => (changeRoom(() => newOwn()), onbuild?.())}>
      <span class="swatch wheel" aria-hidden="true"><Icon name="plus" size={30} /></span>
      <span class="name">Build your own</span>
      <small>Mix parts of any theme</small>
    </button>
  {/if}
  {#each CARDS as [l, name, said] (l)}{@render card(l, name, said, paint(l), l === 'glass', l === 'album')}{/each}
</div>

<style>
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 12px;
  }
  .card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 10px 10px 12px;
    border: 1px solid var(--nib-line);
    border-radius: var(--sk-row-r, 14px);
    background: var(--nib-glass);
    color: var(--nib-ink);
    text-align: left;
    font: 16px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .card:hover {
    background: var(--nib-glass2);
  }
  .card[aria-checked='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 16%, transparent);
    box-shadow: 0 0 0 1px var(--nib-brass);
  }
  .card:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
  }
  .name {
    max-width: 100%;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
    padding: 0 4px;
    font-weight: 700;
  }
  small {
    padding: 0 4px;
    color: var(--set-said, var(--nib-muted));
    font-size: 14px;
    line-height: 1.4;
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
    gap: 6px;
    width: 100%;
    height: var(--swatch, 104px);
    /* (a third of what's drawn while the builder below is used: not while it's scrolled out of sight) */
    content-visibility: auto;
    margin-bottom: 8px;
    padding: 8px;
    box-sizing: border-box;
    border-radius: 9px;
    overflow: hidden;
    background:
      linear-gradient(color-mix(in srgb, var(--g) 45%, transparent), color-mix(in srgb, var(--g) 45%, transparent)),
      var(--b, linear-gradient(120deg, var(--nib-amb), var(--g))) center / cover no-repeat,
      var(--g);
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  /* (Nibify's cover blurred, as the room has it; Liquid Glass's as it is, under panes with a lit rim) */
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
    padding: 8px 6px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--g) 34%, transparent);
    backdrop-filter: blur(2px) saturate(1.5);
    box-shadow:
      inset 1px 1px 0 rgba(255, 255, 255, 0.55),
      inset -1px -1px 0 rgba(255, 255, 255, 0.22),
      0 4px 10px rgba(0, 0, 0, 0.3);
  }
  .swatch.clear > .bar {
    padding: 0 8px;
  }
  .swatch.wheel {
    display: grid;
    grid-template: none;
    place-items: center;
    color: var(--nib-ink);
    background: conic-gradient(from 30deg, var(--nib-brass), var(--nib-amb), var(--nib-glass2), var(--nib-brass));
  }
  .list,
  .bar {
    display: flex;
    border-radius: 5px;
    background: color-mix(in srgb, var(--s) 74%, transparent);
  }
  .list {
    flex-direction: column;
    gap: 6px;
    padding: 8px 6px;
  }
  .list i {
    height: 4px;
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
    gap: 6px;
    align-content: center;
  }
  .covers i {
    aspect-ratio: 1;
    border-radius: 4px;
    background: color-mix(in srgb, var(--i) 20%, transparent);
  }
  .covers i:nth-child(1) {
    background: var(--a);
  }
  .bar {
    grid-column: 1 / -1;
    align-items: center;
    padding: 0 8px;
  }
  .bar i {
    flex: 1;
    height: 3px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--a) 42%, color-mix(in srgb, var(--i) 24%, transparent) 0);
  }
</style>
