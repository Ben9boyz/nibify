<!--
  Settings → Record, with the pressing on Shuffle: the pressings an album may be given, each a small record to tick.
  The last one ticked stays.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { flipRandom, PRESSES, setRandomFrom, settings, type Press } from '../lib/settings.svelte';

  let { options, disc }: { options: readonly (readonly [Press, string])[]; disc: Snippet<[Press]> } = $props();
  const picked = $derived(settings.randomFrom);
</script>

<div class="from" role="group" aria-label="Shuffle picks from">
  <div class="head">
    <span class="lbl">Shuffle picks from <span class="n">{picked.length} of {PRESSES.length}</span></span>
    <button type="button" class="all" disabled={picked.length === PRESSES.length} onclick={() => setRandomFrom(PRESSES)}>Tick all</button>
  </div>
  <div class="grid">
    {#each options as [v, name] (v)}
      {@const on = picked.includes(v)}
      <button type="button" class="one" role="checkbox" aria-checked={on} aria-disabled={on && picked.length === 1} title={on && picked.length === 1 ? 'It needs one to pick from' : undefined} onclick={() => flipRandom(v)}>
        {@render disc(v)}
        <span class="tick" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2.5 6.4 5 8.8l4.6-5.4" /></svg></span>
        {name}
      </button>
    {/each}
  </div>
</div>

<style>
  .from {
    display: grid;
    gap: 10px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .lbl {
    font-weight: 600;
  }
  .n {
    margin-left: 6px;
    color: var(--nib-muted);
    font-weight: 500;
    font-size: 12.5px;
  }
  .all {
    border: 0;
    background: none;
    color: color-mix(in srgb, var(--nib-brass) 82%, var(--nib-ink));
    font: 600 12.5px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .all:disabled {
    visibility: hidden;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(82px, 1fr));
    gap: 6px;
  }
  .one {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 7px;
    padding: 9px 2px 7px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--nib-ink);
    font: 600 12px/1.2 'Manrope', sans-serif;
    text-align: center;
    cursor: pointer;
  }
  .one:hover {
    background: var(--nib-glass2);
  }
  .one:is(:focus-visible),
  .all:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .one[aria-checked='false'] {
    color: var(--nib-muted);
  }
  .one > :global(.disc) {
    transition: opacity 0.15s;
  }
  .one[aria-checked='false'] > :global(.disc) {
    opacity: 0.32;
  }
  .tick {
    position: absolute;
    top: 6px;
    left: calc(50% + 12px);
    width: 18px;
    height: 18px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--nib-brass);
    color: var(--nib-on-brass);
    transition:
      opacity 0.15s,
      transform 0.15s;
  }
  .one[aria-checked='false'] .tick {
    opacity: 0;
    transform: scale(0.6);
  }
  .tick svg {
    width: 11px;
    height: 11px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
