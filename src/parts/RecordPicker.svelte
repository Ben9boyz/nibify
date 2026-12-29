<!--
  Another record without leaving full screen (parts/FullScreen.svelte): three that go with what's on (lib/vibe) look in over
  the window's right edge as the mouse moves, and go again with it at rest. Pointed at, one slides out and says its name;
  pressed, it plays. The small crate under them brings all your albums and playlists out in a panel there, the turntable
  still in view: latest first, with a search; one pressed plays, and they go back.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { searchable, wordsOf } from '../lib/finds';
  import { say, tryTo } from '../lib/say';
  import { known, vibeOf, type Known, type OnNow } from '../lib/vibe';
  import type { ShelfRecord, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let { spotify, still, now, open = $bindable(false), onplay }: { spotify: SpotifyAdapter; still: boolean; /** what's on */ now: OnNow | null; open?: boolean; onplay: () => void } = $props();

  const playing = $derived(now?.from ?? []);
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

  // the three: found a moment after a song has begun (its own things come first), and never changed under the mouse
  let peeking = $state.raw<ShelfRecord[]>([]);
  let found3 = $state.raw<ShelfRecord[]>([]);
  let over = $state(false);
  let told: Known | null = null;
  const song = $derived(now?.uri);
  $effect(() => {
    if (!song || !shelf) return;
    let gone = false;
    const soon = setTimeout(
      () =>
        untrack(() => {
          void vibeOf(spotify, shelf!, now!, (told ??= known(spotify))).then((r) => {
            if (!gone) found3 = r;
          });
        }),
      untrack(() => peeking.length) ? 2500 : 0,
    );
    return () => {
      gone = true;
      clearTimeout(soon);
    };
  });
  $effect(() => {
    if (!over) peeking = found3;
  });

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
  /** with the arrows from the search down among the records, about in them, and up again */
  function about(e: KeyboardEvent): void {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
    const inField = e.target === field;
    if (!by || !list || e.altKey || e.ctrlKey || e.metaKey || (inField && e.key !== 'ArrowDown')) return;
    const all = [...list.querySelectorAll<HTMLElement>('.rec')];
    const at = all.indexOf(e.target as HTMLElement);
    if (!inField && at < 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (inField) all[0]?.focus();
    else if (at + by < 0) field?.focus();
    else (all[at + by] ?? all.at(-1))?.focus();
  }
  const first = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !search) return;
    e.preventDefault();
    if (found[0]) put(found[0]);
    else say('Nothing by that name in your library');
  };
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
</script>

<div class="edge" class:away={still || open} role="group" aria-label="Goes with this" onpointerenter={() => (over = true)} onpointerleave={() => (over = false)}>
  {#each peeking as r (r.uri)}
    <button class="peek" type="button" onclick={() => put(r)} aria-label="Play {r.name}" in:fade={{ duration: calm ? 0 : 500 }}>
      <span class="slip"><i></i><Cover src={r.imageUrl} title={r.name} class="pic" /></span>
      <span class="says" aria-hidden="true"><b>{r.name}</b>{r.by}</span>
    </button>
  {/each}
  <button class="all" type="button" bind:this={edge} onclick={show} aria-label="Choose another record" aria-expanded={open} title="All your records"><Icon name="crate" size={15} /></button>
</div>

{#if open}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="picker" role="group" aria-label="Choose another record" onkeydown={about} transition:fly={{ x: 40, duration: calm ? 0 : 240 }}>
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
    --out: cubic-bezier(0.2, 0.9, 0.25, 1);
    position: absolute;
    top: 50%;
    right: 0;
    z-index: 4;
    display: grid;
    justify-items: end;
    gap: 8px;
    padding: 20px 0 20px 12px;
    opacity: 0.5;
    transform: translateY(-50%);
    transition: opacity 0.45s;
  }
  .edge:is(:hover, :focus-within) {
    opacity: 1;
    transition-duration: 0.15s;
  }
  .edge.away:not(:focus-within) {
    opacity: 0;
  }
  /* (what's pressed stays where it is, the record slides out of it: moving with it, it slid from under the mouse) */
  .peek {
    position: relative;
    display: block;
    width: 34px;
    height: 56px;
    padding: 0;
    border: 0;
    background: none;
  }
  .edge .peek:focus-visible {
    outline: none;
  }
  .slip {
    position: absolute;
    top: 0;
    right: 0;
    width: 56px;
    height: 56px;
    transform: translateX(48px);
    transition: transform 0.38s var(--out);
  }
  .edge:is(:hover, :focus-within) .slip {
    transform: translateX(30px);
  }
  .edge .peek:is(:hover, :focus-visible) .slip {
    transform: translateX(-10px);
  }
  .slip :global(.pic) {
    position: absolute;
    inset: 0;
    display: grid;
    width: 56px;
    height: 56px;
    border-radius: 3px;
    object-fit: cover;
    box-shadow:
      inset 0 0 0 0.5px rgba(255, 255, 255, 0.2),
      0 4px 12px rgba(0, 0, 0, 0.35);
  }
  .peek:focus-visible .slip :global(.pic) {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  /* the record, in the mouth of its sleeve */
  .slip i {
    position: absolute;
    inset: 2px;
    border-radius: 50%;
    /* fixed colour: a black record with its grooves, a light across it and a paper label, in any room */
    background:
      radial-gradient(circle, #14110f 0 1px, #d9c9a8 1.5px 8px, transparent 8.5px),
      conic-gradient(from 20deg, transparent 0 12%, rgb(255 255 255 / 0.22) 20%, transparent 28% 62%, rgb(255 255 255 / 0.18) 70%, transparent 78%),
      repeating-radial-gradient(circle, #1b1817 0 1px, #100e0d 1px 2.5px);
    transform: translateX(-6px);
    transition: transform 0.5s var(--out) 0.04s;
  }
  .edge .peek:is(:hover, :focus-visible) i {
    transform: translateX(-24px) rotate(-50deg);
  }
  .says {
    position: absolute;
    top: 50%;
    right: 100px;
    display: grid;
    width: max-content;
    max-width: 220px;
    padding: 7px 13px 8px;
    border-radius: 11px;
    background: var(--nib-panel);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 8px 22px -8px rgba(0, 0, 0, 0.5);
    color: var(--nib-muted);
    font-size: 12px;
    line-height: 1.35;
    text-align: right;
    opacity: 0;
    pointer-events: none;
    transform: translate(8px, -50%);
    transition:
      opacity 0.15s,
      transform 0.3s var(--out);
  }
  .says,
  .says b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .says b {
    color: var(--nib-ink);
    font-size: 13px;
    font-weight: 600;
  }
  .edge .peek:is(:hover, :focus-visible) .says {
    opacity: 1;
    transform: translate(0, -50%);
  }
  .all {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    margin: 2px 4px 0 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
  }
  .all:hover {
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  .picker {
    position: absolute;
    /* (under Spotify's own window buttons, 64 px of this corner) */
    inset: 72px 24px 24px auto;
    z-index: 6;
    display: flex;
    flex-direction: column;
    gap: 12px;
    /* (no wider than what's beside the controls: they stay in reach) */
    width: clamp(288px, 27cqi, 400px);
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
  /* (narrow, the song under the turntable: beside the record, off the end of the bars) */
  @container (max-width: 760px) {
    .edge {
      top: 180px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .slip,
    .slip i,
    .says {
      transition: none;
    }
  }
</style>
