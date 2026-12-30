<!--
  Home as it's set, small, in the setup (Setup.svelte) and as the page of the window in Settings (`big`, WindowPreview.svelte: there
  the page itself is seen until something about an open album or playlist is changed): a row of your own covers (those on the page behind, else the playing
  one's), and one of them opening as "An album opens" says, over and over as the choices change; the names, the record
  peeking out and the library with it. A press on a cover opens that one. A picture of it all: nothing in it plays.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { clock } from '../lib/format';
  import { patiently } from '../lib/patient';
  import { homePath } from '../home';
  import { LIST_COLUMNS, settings } from '../lib/settings.svelte';
  import type { Album, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import Sleeve from './Sleeve.svelte';

  let { spotify, big = false, plays = false }: { spotify: SpotifyAdapter; big?: boolean; /** play counts on the covers */ plays?: boolean } = $props();

  interface Shown { uri: string; name: string; image: string | null }
  const COVERS = 7;
  /** the covers are seen closed this long, before one opens */
  const CLOSED_MS = 650;
  const NAMES = ['Harbour Lights', 'Second Summer', 'The Glass Hour', 'Low Tide', 'Paper Moons', 'Northbound', 'Glasshouse'];

  /** as many as fit, in the small window */
  const FIT = { playlists: 5, albums: 6 };
  /** as many covers are found at most (the most in a row) */
  const MOST = 20;

  /** a card's title lies no deeper in it than this */
  const CARD_DEEP = 6;

  /** your albums on the page behind, the one playing first */
  function yours(most: number): Shown[] {
    const { track } = spotify.nowPlaying();
    const all: Shown[] = track ? [{ uri: track.album.uri, name: track.album.name, image: track.coverUrl }] : [];
    for (const el of document.querySelectorAll<HTMLElement>('.Root__main-view [data-uri^="spotify:album:"]')) {
      if (all.length >= most) break;
      const image = el.querySelector('img')?.src;
      const name = el.querySelector('.acc-tile-name, .acc-name')?.textContent?.trim();
      if (image && name && !all.some((c) => c.uri === el.dataset.uri || c.image === image)) all.push({ uri: el.dataset.uri!, name, image });
    }
    // (with Spotify's own Home: the albums on its page and in its library, whose cards carry them in their title's id)
    for (const title of document.querySelectorAll<HTMLElement>('[id^="card-title-spotify:album:"], [id^="listrow-title-spotify:album:"]')) {
      if (all.length >= most) break;
      const uri = title.id.slice(title.id.indexOf('spotify:'));
      let box: HTMLElement | null = title;
      for (let up = 0; box && !box.querySelector('img') && up < CARD_DEEP; up++) box = box.parentElement;
      const image = box?.querySelector('img')?.src;
      const name = title.textContent?.trim();
      if (image && name && !all.some((c) => c.uri === uri || c.image === image)) all.push({ uri, name, image });
    }
    // (none to be found: made-up ones, without a cover)
    for (const name of NAMES) if (all.length < COVERS) all.push({ uri: '', name, image: null });
    return all;
  }
  const covers = untrack(() => yours(big ? MOST : COVERS));
  /** this many of them, round again when there are fewer */
  const some = (n: number, from = 0): Shown[] => Array.from({ length: n }, (_, i) => covers[(i + from) % covers.length]!);
  /** Spotify's own Home: its page, whose albums open as Spotify's own pages do, so nothing opens in here */
  const theirs = $derived(homePath() === '/');
  const across = $derived(theirs || !big ? (big ? FIT.albums : COVERS) : settings.perRowAlbums || FIT.albums);
  const lists = $derived(settings.perRow || FIT.playlists);

  const row2 = $derived(theirs ? across : lists);

  /** a library on the left: nibify's when it's on, Spotify's with Spotify's Home */
  const lib = $derived(settings.library || settings.home === 'spotify');

  let at = $state(1);
  let pulled = $state(false);
  const open = $derived(pulled && !theirs);
  // opened anew for each way it can, and each cover
  let again = $state(0);
  /** what opened is a playlist */
  let list = $state(false);
  const how = $derived(list ? settings.listOpens : settings.albumOpens);
  /** a playlist's cover was pressed */
  let asked = false;
  let was = '';
  let before = '';
  let flew = false;
  $effect(() => {
    void [at, again, settings.sleeveFlies, settings.listOpens];
    const album = settings.albumOpens;
    pulled = false;
    const first = !was;
    // (what changed only for playlists is shown on one)
    const lists = asked || (!first && was === album && settings.listOpens !== before) || (album !== 'sleeve' && settings.listOpens === 'sleeve' && flew !== settings.sleeveFlies && !first);
    [was, before, flew, asked] = [album, settings.listOpens, settings.sleeveFlies, false];
    // (the page first, as it's all there to be seen)
    if (big && first) return;
    list = lists;
    const t = setTimeout(() => (pulled = true), CLOSED_MS);
    return () => clearTimeout(t);
  });
  // (in Settings: what a choice is about is what's shown)
  const told = <T,>(what: () => T, then: () => void) => {
    let was = untrack(() => JSON.stringify(what()));
    $effect(() => {
      const now = JSON.stringify(what());
      if (now === was) return;
      was = now;
      if (big) untrack(then);
    });
  };
  const show = (playlist: boolean) => ((list = playlist), (pulled = true));
  told(() => settings.albumWithout, () => show(false));
  told(() => settings.recordPeeks, () => show(settings.albumOpens === 'pull'));
  told(() => settings.listWithout, () => show(true));
  told(() => [settings.perRow, settings.perRowAlbums, settings.labels, settings.coverLine, settings.home, plays], () => (pulled = false));
  /** an open one's columns, in their order */
  const columns = $derived(LIST_COLUMNS.filter(([c]) => (list || (c !== 'album' && c !== 'added')) && !(list ? settings.listWithout : settings.albumWithout).includes(c)));
  /** it's under the playlists' row */
  const under = $derived(big && list);
  const row = $derived(under ? row2 : across);
  let second = $state<HTMLElement>();
  /** the page is scrolled down to it, so its songs are seen */
  const lift = $derived(under && open && how === 'drop' ? (second?.offsetTop ?? 0) : 0);
  const DATES = ['12 Mar', '9 Mar', '28 Feb', '3 Feb', '17 Jan', '5 Jan', '30 Dec', '11 Dec', '2 Dec', '19 Nov'];

  /** where the playlists' covers begin among them */
  const LISTS_FROM = 5;
  const one = $derived(covers[(at + (big && list ? LISTS_FROM : 0)) % covers.length]!);
  const press = (i: number, playlist: boolean) => {
    asked = playlist;
    if (i === at) again++;
    else at = i;
  };

  let album = $state.raw<Album | null>(null);
  $effect(() => {
    const { uri } = one;
    album = null;
    if (!uri) return;
    return patiently(() => spotify.album(uri), { got: (a) => (album = a), failed: () => {} }).stop;
  });
  /** as many songs as there's room for */
  const COUNT = $derived(big ? { drop: 5, sleeve: 11, pull: 10 } : { drop: 6, sleeve: 7, pull: 6 });
  const songs = $derived((album?.uri === one.uri ? album.songs : []).slice(0, COUNT[how]));
  const rows = $derived(songs.length ? songs.map((s) => [s.name, clock(s.durationMs)] as const) : Array.from({ length: COUNT[how] }, () => ['', ''] as const));
  const by = $derived(album?.artists?.[0]?.name ?? '');
</script>

{#snippet columned()}
  <li class="heads"><span class="no">#</span><span>Title</span>{#each columns as [c, name] (c)}<span data-c={c}>{name}</span>{/each}</li>
  {#each rows as [name, long], i (i)}
    <li class:blank={!name}>
      <span class="no">{i + 1}</span><span class="song">{name}</span>
      {#each columns as [c] (c)}
        <span data-c={c}>{#if c === 'bar'}<i class="pop" style:--n="{[92, 74, 61, 80, 45, 66, 38][i % 7]}%"></i>{:else if c === 'streams'}{[48, 31, 22, 37, 12, 19, 8][i % 7]} M{:else if c === 'plays'}{[24, 17, 9, 31, 5, 12, 2][i % 7]}{:else if c === 'length'}{long || `3:${40 - i}`}{:else if c === 'added'}{DATES[i % 10]}{:else}{covers[(i * 3) % covers.length]!.name}{/if}</span>
      {/each}
    </li>
  {/each}
{/snippet}
{#snippet tile(c: Shown, i: number, album: boolean)}
  <button type="button" class="tile" class:lit={open && list !== album && i === at} class:out={open && list !== album && i === at && how === 'sleeve' && settings.sleeveFlies} tabindex={open && how !== 'drop' ? -1 : 0} aria-label="Open {c.name} in the preview" onclick={() => press(i, !album)}>
    <span class="pic"><Cover src={c.image} title={c.name} class="art" /><b class:seen={i === 1}>{c.name}</b>
      {#if big && plays && !theirs}<em>{[24, 9, 61, 17, 33, 5, 12][i % 7]}</em>{/if}
      {#if settings.coverLine && !theirs}<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="1.6" y="1.6" width="96.8" height="96.8" rx="5" pathLength="100" stroke-dasharray="{[64, 100, 22, 0, 81, 0, 45][i % 7]} 200" /></svg>{/if}
    </span>
    <span class="name">{c.name}</span>
  </button>
{/snippet}
{#snippet asSmall()}
  {#each rows as [name, long], i (i)}
    <li class:blank={!name}><span class="no">{i + 1}</span><span class="song">{name}</span><span>{long}</span></li>
  {/each}
{/snippet}
{#snippet buttons()}<span class="buttons"><i class="play"><Icon name="play" size={11} />Play</i><i>Shuffle</i></span>{/snippet}
{#snippet opened()}
    {#if open}
      {#key `${how} ${at} ${list}`}
        <div class="open" style:--notch="{((Math.min(at, row - 1) + 0.5) / row) * 100}%" aria-hidden="true">
          {#if how === 'pull'}
            <div class="top"><span class="art1"><Cover src={one.image} title={one.name} class="art" /></span><span class="words"><small>{list ? 'Playlist' : 'Album'}</small><strong>{one.name}</strong><small>{by}</small></span></div>
            <ol style:--cols={columns.length}>{#if big}{@render columned()}{:else}{@render asSmall()}{/if}</ol>
          {:else}
            <span class="art1" class:peeks={settings.recordPeeks}><Sleeve image={one.image} title={one.name} record={settings.recordPeeks} out={0.3} press={settings.press} labelStyle={settings.labelStyle} label="{by} ★ {one.name} ★" /></span>
            <div class="words"><strong>{one.name}</strong><small>{by}</small>{@render buttons()}<ol style:--cols={columns.length}>{#if big}{@render columned()}{:else}{@render asSmall()}{/if}</ol></div>
          {/if}
        </div>
      {/key}
    {/if}
{/snippet}

<div class="home" class:big role={big ? undefined : 'group'} aria-label={big ? undefined : 'Preview'} data-opens={how} data-names={theirs ? 'under' : settings.labels} class:lib class:still={!settings.sleeveFlies}>
  {#if lib && !big}<div class="library" aria-hidden="true">{#each covers as c, i (i)}<span><Cover src={c.image} title={c.name} class="thumb" /><i></i></span>{/each}</div>{/if}
  <div class="view" inert={theirs} style:translate="0 {-lift}px">
    {#if big && theirs}
      <div class="quick" class:under={open && how !== 'drop'}>{#each some(8, 3) as c, i (i)}<span><Cover src={c.image} title={c.name} class="thumb" />{c.name}</span>{/each}</div>
    {/if}
    {#if big}<h5 class:under={open && how !== 'drop'}>{theirs ? 'Made for you' : 'My albums'}</h5>{/if}
    <div class="row" class:under={open && how !== 'drop'} style:--n={across}>
      {#if big}{#each some(across) as c, i (i)}{@render tile(c, i, true)}{/each}{:else}
      {#each covers as c, i (i)}
        <button type="button" class="tile" class:lit={i === at && !theirs} class:out={open && i === at && how === 'sleeve' && settings.sleeveFlies} tabindex={open && how !== 'drop' ? -1 : 0} aria-label="Open {c.name} in the preview" onclick={() => press(i, false)}>
          <span class="pic"><Cover src={c.image} title={c.name} class="art" /><b>{c.name}</b></span>
          <span class="name">{c.name}</span>
        </button>
      {/each}{/if}
    </div>
    {#if theirs && !big}<div class="row next" style:--n={across}>{#each some(across, 3) as c, i (i)}{@render tile(c, i, false)}{/each}</div>{/if}
    {#if !under}{@render opened()}{/if}
    {#if big}
      <h5 bind:this={second} class:under={open && how !== 'drop'}>{theirs ? 'Recently played' : 'My playlists'}</h5>
      <div class="row" class:under={open && how !== 'drop'} style:--n={row2}>{#each some(row2, LISTS_FROM) as c, i (i)}{@render tile(c, i, false)}{/each}</div>
      {#if under}{@render opened()}{/if}
      <div class="row" class:under={open && how !== 'drop'} style:--n={row2}>{#each some(row2, LISTS_FROM + row2) as c, i (i)}{@render tile(c, i + row2, false)}{/each}</div>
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
    transition: translate 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(var(--n, 7), minmax(0, 1fr));
    gap: 12px;
    transition: opacity 0.25s;
  }
  .row.next {
    margin-top: 18px;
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
  /* the page of the window in Settings */
  .big {
    position: static;
    height: 100%;
    margin: 0;
    padding: 4px 6px 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
    font-size: 13px;
  }
  .big .view {
    gap: 0;
  }
  .big .row {
    flex: none;
    gap: 16px 14px;
  }
  .big :is(.pic, .tile) {
    border-radius: var(--sk-cover-r, 7px);
  }
  .big .pic {
    box-shadow: var(--sk-frame, none);
  }
  h5 {
    flex: none;
    margin: 10px 0 12px;
    font: var(--sk-weight, 500) 24px/1.2 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: var(--sk-track, 0);
    transition: opacity 0.25s;
  }
  .row + h5,
  .open + h5 {
    margin-top: 22px;
  }
  .quick {
    flex: none;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 12px;
    transition: opacity 0.25s;
  }
  .quick span {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 44px;
    overflow: hidden;
    border-radius: 5px;
    background: var(--nib-glass);
    font-weight: 700;
    white-space: nowrap;
  }
  .quick :global(.thumb) {
    flex: none;
    width: 44px;
    height: 44px;
  }
  .big[data-names='hover'] .seen {
    opacity: 1;
  }
  .pic em {
    position: absolute;
    top: 7px;
    right: 7px;
    padding: 1px 8px;
    border-radius: 99px;
    /* fixed colour: on a cover, whatever is on it */
    background: rgba(0, 0, 0, 0.62);
    color: #fff;
    font: 700 11px/1.6 'Manrope', sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .pic svg {
    position: absolute;
    inset: 0;
    fill: none;
    stroke: var(--nib-brass);
    stroke-width: 2.6;
    stroke-linecap: butt;
  }
  .big[data-opens='drop'] .open {
    flex: none;
    height: 252px;
    margin-top: 16px;
  }
  .big[data-opens='drop'] .art1 {
    width: 170px;
  }
  .big[data-opens='sleeve'] .art1 {
    width: 330px;
  }
  .big[data-opens='sleeve'] .open {
    align-items: center;
  }
  .big ol {
    display: block;
    margin-top: 10px;
  }
  .big li {
    grid-template-columns: 22px minmax(90px, 2.2fr) repeat(var(--cols), minmax(0, 1fr));
    gap: 12px;
    padding: 5px 0;
  }
  .big .open li > span {
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .big li [data-c] {
    color: var(--nib-muted);
    text-align: right;
    animation: appear 0.3s ease-out;
  }
  .big li [data-c='album'],
  .big li [data-c='added'] {
    text-align: left;
  }
  .heads {
    border-bottom: 1px solid var(--nib-line);
    color: var(--nib-muted);
    font-size: 11.5px;
  }
  .pop {
    display: inline-block;
    width: min(64px, 100%);
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--nib-brass) var(--n), color-mix(in srgb, var(--nib-ink) 16%, transparent) var(--n));
    vertical-align: middle;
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
