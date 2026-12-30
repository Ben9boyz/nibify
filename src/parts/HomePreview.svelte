<!--
  Home as it's set, small, in the setup (Setup.svelte): a row of your own covers (those on the page behind, else the playing
  one's), and one of them opening as "An album opens" says, over and over as the choices change; the names, the record
  peeking out and the library with it. A press on a cover opens that one. A picture of it all: nothing in it plays.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { clock } from '../lib/format';
  import { patiently } from '../lib/patient';
  import { settings } from '../lib/settings.svelte';
  import type { Album, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import Sleeve from './Sleeve.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  interface Shown { uri: string; name: string; image: string | null }
  const COVERS = 7;
  /** the covers are seen closed this long, before one opens */
  const CLOSED_MS = 650;
  const NAMES = ['Harbour Lights', 'Second Summer', 'The Glass Hour', 'Low Tide', 'Paper Moons', 'Northbound', 'Glasshouse'];

  /** your albums on the page behind, the one playing first */
  function yours(): Shown[] {
    const { track } = spotify.nowPlaying();
    const all: Shown[] = track ? [{ uri: track.album.uri, name: track.album.name, image: track.coverUrl }] : [];
    for (const el of document.querySelectorAll<HTMLElement>('.Root__main-view [data-uri^="spotify:album:"]')) {
      if (all.length >= COVERS) break;
      const image = el.querySelector('img')?.src;
      const name = el.querySelector('.acc-tile-name, .acc-name')?.textContent?.trim();
      if (image && name && !all.some((c) => c.uri === el.dataset.uri || c.image === image)) all.push({ uri: el.dataset.uri!, name, image });
    }
    // (none to be found: made-up ones, without a cover)
    for (const name of NAMES) if (all.length < COVERS) all.push({ uri: '', name, image: null });
    return all;
  }
  const covers = untrack(yours);

  /** a library on the left: nibify's when it's on, Spotify's with Spotify's Home */
  const lib = $derived(settings.library || settings.home === 'spotify');

  let at = $state(1);
  let open = $state(false);
  const how = $derived(settings.albumOpens);
  // opened anew for each way it can, and each cover
  let again = $state(0);
  $effect(() => {
    void [how, at, again, settings.sleeveFlies];
    open = false;
    const t = setTimeout(() => (open = true), CLOSED_MS);
    return () => clearTimeout(t);
  });
  const one = $derived(covers[at]!);

  let album = $state.raw<Album | null>(null);
  $effect(() => {
    const { uri } = one;
    album = null;
    if (!uri) return;
    return patiently(() => spotify.album(uri), { got: (a) => (album = a), failed: () => {} }).stop;
  });
  /** as many songs as there's room for */
  const COUNT = { drop: 6, sleeve: 7, pull: 6 };
  const songs = $derived((album?.uri === one.uri ? album.songs : []).slice(0, COUNT[how]));
  const rows = $derived(songs.length ? songs.map((s) => [s.name, clock(s.durationMs)] as const) : Array.from({ length: COUNT[how] }, () => ['', ''] as const));
  const by = $derived(album?.artists?.[0]?.name ?? '');
</script>

{#snippet list()}
  {#each rows as [name, long], i (i)}
    <li class:blank={!name}><span class="no">{i + 1}</span><span class="song">{name}</span><span>{long}</span></li>
  {/each}
{/snippet}
{#snippet buttons()}<span class="buttons"><i class="play"><Icon name="play" size={11} />Play</i><i>Shuffle</i></span>{/snippet}

<div class="home" role="group" aria-label="Preview" data-opens={how} data-names={settings.labels} class:lib class:still={!settings.sleeveFlies}>
  {#if lib}<div class="library" aria-hidden="true">{#each covers as c, i (i)}<span><Cover src={c.image} title={c.name} class="thumb" /><i></i></span>{/each}</div>{/if}
  <div class="view">
    <div class="row" class:under={open && how !== 'drop'}>
      {#each covers as c, i (i)}
        <button type="button" class="tile" class:lit={i === at} class:out={open && i === at && how === 'sleeve' && settings.sleeveFlies} tabindex={open && how !== 'drop' ? -1 : 0} aria-label="Open {c.name} in the preview" onclick={() => (at === i ? again++ : (at = i))}>
          <span class="pic"><Cover src={c.image} title={c.name} class="art" /><b>{c.name}</b></span>
          <span class="name">{c.name}</span>
        </button>
      {/each}
    </div>
    {#if open}
      {#key `${how} ${at}`}
        <div class="open" style:--notch="{((at + 0.5) / COVERS) * 100}%" aria-hidden="true">
          {#if how === 'pull'}
            <div class="top"><span class="art1"><Cover src={one.image} title={one.name} class="art" /></span><span class="words"><small>Album</small><strong>{one.name}</strong><small>{by}</small></span></div>
            <ol>{@render list()}</ol>
          {:else}
            <span class="art1" class:peeks={settings.recordPeeks}><Sleeve image={one.image} title={one.name} record={settings.recordPeeks} out={0.3} press={settings.press} labelStyle={settings.labelStyle} label="{by} ★ {one.name} ★" /></span>
            <div class="words"><strong>{one.name}</strong><small>{by}</small>{@render buttons()}<ol>{@render list()}</ol></div>
          {/if}
        </div>
      {/key}
    {/if}
  </div>
</div>

<style>
  .home {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    gap: 12px;
    height: 330px;
    margin-bottom: 2px;
    padding: 14px;
    box-sizing: border-box;
    border-radius: 16px;
    overflow: hidden;
    background: var(--nib-paint);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 14px 30px -18px color-mix(in srgb, var(--nib-shadow) 80%, transparent);
    font-size: 12px;
  }
  .library {
    display: grid;
    align-content: start;
    gap: 9px;
    width: 104px;
    flex: none;
    padding: 9px;
    border-radius: 9px;
    background: var(--nib-card);
    animation: slide 0.35s ease-out;
  }
  .library span {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .library :global(.thumb) {
    flex: none;
    width: 22px;
    height: 22px;
    border-radius: 4px;
  }
  .library i {
    flex: 1;
    height: 4px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--nib-ink) 26%, transparent);
  }
  .view {
    position: relative;
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 12px;
    transition: opacity 0.25s;
  }
  /* (what opened fills the view) */
  .under {
    opacity: 0;
    pointer-events: none;
  }
  .tile {
    display: block;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 7px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .tile:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .pic {
    position: relative;
    display: block;
    aspect-ratio: 1;
    border-radius: 6px;
    overflow: hidden;
    transition: transform 0.25s;
  }
  .lit .pic {
    box-shadow: 0 0 0 2px var(--nib-brass);
  }
  .tile:hover .pic {
    transform: translateY(-2px);
  }
  .out .pic {
    visibility: hidden;
  }
  .pic :global(.art),
  .art1 :global(.art) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* on hover: over the cover pointed at, and over the one that opens, so it's seen without */
  .pic b {
    position: absolute;
    inset: auto 0 0;
    padding: 18px 8px 7px;
    /* fixed colour: white on the dark foot of a cover, as Home has it */
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.78));
    color: #fff;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
    opacity: 0;
    transition: opacity 0.2s;
  }
  [data-names='hover'] :is(.lit, .tile:hover) b {
    opacity: 1;
  }
  .name {
    display: block;
    margin-top: 6px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  [data-names='hover'] .name {
    display: none;
  }
  .open {
    display: flex;
    gap: 22px;
    min-height: 0;
    box-sizing: border-box;
    border-radius: 12px;
    background: var(--nib-texture, none), var(--nib-panel);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 16px 30px -16px color-mix(in srgb, var(--nib-shadow) 80%, transparent);
  }
  /* under its row, with a point to its cover */
  [data-opens='drop'] .open {
    position: relative;
    flex: 1;
    margin-top: 14px;
    padding: 14px 18px;
    animation: unfold 0.38s cubic-bezier(0.16, 1, 0.3, 1);
    transform-origin: var(--notch) top;
  }
  [data-opens='drop'] .open::before {
    content: '';
    position: absolute;
    top: -8px;
    left: var(--notch);
    border: 8px solid transparent;
    border-top: 0;
    border-bottom-color: var(--nib-panel);
    transform: translateX(-50%);
  }
  /* the cover turned over, or Spotify's page: all of the view */
  [data-opens='sleeve'] .open,
  [data-opens='pull'] .open {
    position: absolute;
    inset: 0;
    padding: 20px 22px;
  }
  [data-opens='sleeve'] .open {
    animation: over 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
    transform-origin: var(--notch) 30%;
  }
  .still[data-opens='sleeve'] .open {
    animation: appear 0.16s ease-out;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  [data-opens='pull'] .open {
    flex-direction: column;
    gap: 14px;
    animation: slide 0.3s ease-out;
  }
  .art1 {
    flex: none;
    align-self: flex-start;
    width: 116px;
  }
  [data-opens='sleeve'] .art1 {
    width: 248px;
  }
  [data-opens='pull'] .art1 {
    width: 84px;
    height: 84px;
    border-radius: 5px;
    overflow: hidden;
  }
  /* (room for the record that looks out of it) */
  .art1.peeks {
    margin-right: 34px;
  }
  [data-opens='sleeve'] .art1.peeks {
    margin-right: 74px;
  }
  .top {
    display: flex;
    align-items: flex-end;
    gap: 18px;
  }
  .words {
    flex: 1;
    min-width: 0;
  }
  strong {
    display: block;
    overflow: hidden;
    font: var(--sk-weight, 500) 21px/1.2 var(--nib-display, 'Fraunces'), serif;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  [data-opens='pull'] strong {
    font: 800 30px/1.15 'Manrope', sans-serif;
    letter-spacing: -0.02em;
  }
  small {
    color: var(--nib-muted);
    font-size: 12px;
  }
  .buttons {
    display: flex;
    gap: 6px;
    margin-top: 8px;
  }
  [data-opens='drop'] .buttons {
    display: none;
  }
  .buttons i {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 12px;
    border-radius: 99px;
    background: var(--nib-glass2);
    font-style: normal;
    font-weight: 700;
    font-size: 11px;
  }
  .buttons .play {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  ol {
    display: grid;
    margin: 8px 0 0;
    padding: 0;
    list-style: none;
  }
  [data-opens='drop'] ol {
    grid-template: repeat(3, auto) / 1fr 1fr;
    grid-auto-flow: column;
    column-gap: 26px;
  }
  li {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) auto;
    gap: 6px;
    padding: 3px 0;
    font-variant-numeric: tabular-nums;
  }
  [data-opens='sleeve'] li,
  [data-opens='pull'] li {
    padding: 4px 0;
  }
  .no,
  li > :last-child {
    color: var(--nib-muted);
  }
  .song {
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .blank .song {
    height: 4px;
    width: 62%;
    align-self: center;
    border-radius: 2px;
    background: color-mix(in srgb, var(--nib-ink) 26%, transparent);
  }
  .blank:nth-child(even) .song {
    width: 44%;
  }
  @keyframes slide {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
  @keyframes unfold {
    from {
      opacity: 0;
      transform: scaleY(0.7);
    }
  }
  @keyframes over {
    from {
      opacity: 0;
      transform: perspective(1200px) rotateY(-80deg) scale(0.35);
    }
  }
  @media (max-height: 640px) {
    .home {
      position: static;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .open,
    .library {
      animation: none !important;
    }
  }
</style>
