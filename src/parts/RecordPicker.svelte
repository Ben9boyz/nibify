<!--
  Another record without leaving full screen (parts/FullScreen.svelte): three sleeves look in over the window's right edge as
  the mouse moves, and go again with it at rest. Pressed, your albums and playlists come out in a small panel
  there, the turntable still in view: latest first, with a search; one pressed plays, and they go back.
-->
<script lang="ts">
  import { fly } from 'svelte/transition';
  import { searchable, wordsOf } from '../lib/finds';
  import { say, tryTo } from '../lib/say';
  import type { ShelfRecord, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let { spotify, still, playing, open = $bindable(false), onplay }: { spotify: SpotifyAdapter; still: boolean; /** what's on now */ playing: readonly (string | null | undefined)[]; open?: boolean; onplay: () => void } = $props();

  type Kind = 'albums' | 'playlists';
  let shelf = $state.raw<Record<Kind, ShelfRecord[]> | null>(null);
  let failed = $state(false);
  let kind = $state<Kind>('albums');
  let search = $state('');
  let field = $state<HTMLInputElement>();
  let edge = $state<HTMLButtonElement>();

  // (read once full screen is up, and again each time it's opened: something may have come since)
  const read = () =>
    spotify.shelf().then(
      (s) => ((shelf = s), (failed = false)),
      () => (failed = !shelf),
    );
  $effect(() => {
    const soon = setTimeout(read, 600);
    return () => clearTimeout(soon);
  });
  const peeking = $derived((shelf ? [...shelf.albums, ...shelf.playlists] : []).filter((r) => r.imageUrl && !playing.includes(r.uri)).slice(0, 3));

  const texts = $derived((shelf?.[kind] ?? []).map((r) => searchable(`${r.name} ${r.by}`)));
  const found = $derived.by(() => {
    const words = wordsOf(search);
    const all = shelf?.[kind] ?? [];
    return words.length ? all.filter((_, i) => words.every((w) => texts[i]!.includes(w))) : all;
  });
  /** drawn a few rows at a time, more as the end comes near */
  const STEP = 60;
  let drawn = $state(STEP);
  let list = $state<HTMLElement>();
  $effect(() => {
    void [kind, search];
    drawn = STEP;
    if (list) list.scrollTop = 0;
  });
  const more = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    if (drawn < found.length && el.scrollTop + el.clientHeight * 2 > el.scrollHeight) drawn += STEP;
  };

  function show(): void {
    open = true;
    void read();
  }
  $effect(() => {
    if (!open) return;
    field?.focus({ preventScroll: true });
    return () => {
      search = '';
      edge?.focus({ preventScroll: true });
    };
  });
  function put(r: ShelfRecord): void {
    open = false;
    void tryTo(`play ${r.name}`, spotify.playAlbum(r.uri), onplay);
  }
  const first = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !search) return;
    e.preventDefault();
    if (found[0]) put(found[0]);
    else say('Nothing by that name in your library');
  };
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
</script>

<button class="edge" class:away={still || open} type="button" bind:this={edge} onclick={show} aria-label="Choose another record" aria-expanded={open} title="Choose another record">
  {#each peeking as r (r.uri)}<span class="peek"><Cover src={r.imageUrl} title={r.name} class="pic" /></span>{:else}<span class="peek plain"><Icon name="crate" size={20} /></span>{/each}
</button>

{#if open}
  <div class="picker" role="group" aria-label="Choose another record" transition:fly={{ x: 40, duration: calm ? 0 : 240 }}>
    <div class="top">
      <label><Icon name="search" size={16} /><input type="text" bind:this={field} bind:value={search} onkeydown={first} placeholder="Find a record" aria-label="Find an album or a playlist" spellcheck="false" autocomplete="off" /></label>
      <button class="close" type="button" onclick={() => (open = false)} aria-label="Put them back" title="Put them back (Esc)"><Icon name="x" size={18} /></button>
    </div>
    <div class="kinds" role="group" aria-label="What to choose from">
      {#each [['albums', 'Albums'], ['playlists', 'Playlists']] as const as [id, name] (id)}<button type="button" aria-pressed={kind === id} onclick={() => (kind = id)}>{name}{#if shelf}<small>{shelf[id].length}</small>{/if}</button>{/each}
    </div>
    <div class="list" bind:this={list} onscroll={more}>
      {#each found.slice(0, drawn) as r (r.uri)}
        <button class="rec" type="button" onclick={() => put(r)} title="Play {r.name}" aria-current={playing.includes(r.uri) ? 'true' : undefined}>
          <Cover src={r.imageUrl} title={r.name} class="pic" />
          <b>{r.name}</b><span>{r.by}</span>
        </button>
      {:else}
        <p>{failed ? 'Your library couldn’t be read just now.' : !shelf ? '' : search ? `Nothing like “${search}” here.` : 'Nothing here yet.'}</p>
      {/each}
    </div>
  </div>
{/if}

<style>
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .edge {
    position: absolute;
    top: 50%;
    right: 0;
    z-index: 4;
    display: grid;
    gap: 6px;
    opacity: 0.55;
    /* (more to press than is seen) */
    padding: 28px 0 28px 26px;
    border: 0;
    background: none;
    transform: translateY(-50%);
    transition: opacity 0.45s;
  }
  .edge:is(:hover, :focus-visible) {
    opacity: 1;
    transition-duration: 0.15s;
  }
  .edge.away:not(:focus-visible) {
    opacity: 0;
  }
  .peek {
    display: block;
    width: 11px;
    height: 44px;
    transition: width 0.28s cubic-bezier(0.2, 0.9, 0.25, 1);
  }
  .peek :global(.pic) {
    display: grid;
    width: 44px;
    height: 44px;
    border-radius: 4px;
    object-fit: cover;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
  }
  .edge:hover .peek,
  .edge:focus-visible .peek {
    width: 36px;
  }
  .peek.plain {
    display: grid;
    place-items: center;
    width: 30px;
    border-radius: 10px 0 0 10px;
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  .picker {
    position: absolute;
    inset: 24px 24px 24px auto;
    z-index: 6;
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: min(400px, calc(100% - 48px));
    padding: 16px 16px 0;
    border-radius: 22px;
    overflow: hidden;
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 18px 50px -12px rgba(0, 0, 0, 0.45);
    /* (solid: covers and names read on it whatever is behind, and there's no blur to work out) */
    background: var(--nib-panel);
  }
  .top {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  label {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 38px;
    padding: 0 14px;
    border-radius: 999px;
    background: var(--nib-glass);
    color: var(--nib-muted);
  }
  label:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--nib-brass);
  }
  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--nib-ink);
    font: inherit;
  }
  input::placeholder {
    color: var(--nib-muted);
  }
  .close {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--nib-glass);
  }
  .kinds {
    display: flex;
    flex: none;
    align-self: flex-start;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    background: var(--nib-glass);
  }
  .kinds button {
    padding: 4px 14px;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--nib-muted);
    font-size: 13px;
    font-weight: 600;
  }
  .kinds button[aria-pressed='true'] {
    background: var(--nib-cream);
    color: var(--nib-on-cream);
  }
  .kinds small {
    margin-left: 7px;
    font-size: 12px;
    font-weight: 500;
  }
  .list {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-content: start;
    gap: 6px 0;
    margin: 0 -8px;
    padding: 0 0 16px;
    overflow-y: auto;
    scrollbar-width: none;
  }
  .rec {
    display: grid;
    gap: 2px;
    min-width: 0;
    align-content: start;
    padding: 8px;
    border: 0;
    border-radius: 12px;
    background: none;
    text-align: left;
    font-size: 12px;
  }
  .rec:hover {
    background: var(--nib-glass);
  }
  .rec :global(.pic) {
    display: grid;
    width: 100%;
    aspect-ratio: 1;
    margin-bottom: 7px;
    border-radius: 5px;
    object-fit: cover;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  }
  .rec > :is(b, span:last-child) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rec > b {
    font-size: 13px;
    font-weight: 600;
  }
  .rec > span:last-child {
    color: var(--nib-muted);
  }
  .rec[aria-current] > b {
    color: color-mix(in srgb, var(--nib-brass) 65%, var(--nib-ink));
  }
  p {
    grid-column: 1 / -1;
    margin: 24px 8px;
    color: var(--nib-muted);
  }
  @media (prefers-reduced-motion: reduce) {
    .peek {
      transition: none;
    }
  }
</style>
