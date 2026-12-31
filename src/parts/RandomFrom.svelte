<!--
  Settings → Record, with the pressing on Shuffle: the pressings an album may be given, each a small record to tick,
  behind Choose…. The last one ticked stays.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { flipRandom, PRESSES, setRandomFrom, settings, type Press } from '../lib/settings.svelte';

  let { options, disc }: { options: readonly (readonly [Press, string])[]; disc: Snippet<[Press]> } = $props();
  let open = $state(false);
  const picked = $derived(settings.randomFrom);
</script>

<div class="from" role="group" aria-label="Shuffle picks from">
  <div class="head">
    <span class="lbl">Shuffle picks from <span class="n">{picked.length} of {PRESSES.length}</span></span>
    <span class="does">
      {#if open}<button type="button" class="all" disabled={picked.length === PRESSES.length} onclick={() => setRandomFrom(PRESSES)}>Tick all</button>{/if}
      <button type="button" class="open" aria-expanded={open} onclick={() => (open = !open)}>{open ? 'Done' : 'Choose…'}</button>
    </span>
  </div>
  {#if open}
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
  {/if}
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
    color: var(--set-said, var(--nib-muted));
    font-weight: 500;
    font-size: 0.89em;
  }
  .all {
    border: 0;
    background: none;
    color: color-mix(in srgb, var(--nib-brass) 82%, var(--nib-ink));
    font: 600 0.89em 'Manrope', sans-serif;
    cursor: pointer;
  }
  .does {
    display: flex;
    gap: 14px;
  }
  .open {
    padding: 9px 16px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass2);
    color: var(--nib-ink);
    font: 600 0.89em 'Manrope', sans-serif;
    cursor: pointer;
    transition: background 0.15s;
  }
  .open:hover {
    background: color-mix(in srgb, var(--nib-ink) 20%, transparent);
  }
  .all:disabled {
    visibility: hidden;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6em, 1fr));
    gap: 6px;
  }
  .one {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 7px;
    padding: 9px 2px 7px;
    border: 0;
    border-radius: var(--sk-row-r, 12px);
    background: none;
    color: var(--nib-ink);
    font: 600 0.84em/1.25 'Manrope', sans-serif;
    text-align: center;
    cursor: pointer;
  }
  .one:hover {
    background: var(--nib-glass2);
  }
  .one:is(:focus-visible),
  .open:focus-visible,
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
