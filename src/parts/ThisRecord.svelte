<!--
  Settings → Record and full screen's Look, with the pressing on Shuffle and a record on: what this one is pressed of,
  and another for it alone (lib/shuffled.ts).
-->
<script lang="ts">
  import { anotherPress, drawnPress, pickedFor, shuffledPress } from '../lib/shuffled';
  import type { Snippet } from 'svelte';
  import type { Press } from '../lib/settings.svelte';

  let { cover, options, disc }: { cover: string; options: readonly (readonly [Press, string])[]; disc?: Snippet<[Press]> } = $props();
  const press = $derived(shuffledPress(cover));
</script>

<div class="this" role="group" aria-label="The record playing now">
  {@render disc?.(press)}
  <span class="what">
    <span class="lbl">The record playing now</span>
    <span class="name" role="status">{options.find(([v]) => v === press)?.[1]}</span>
  </span>
  {#if pickedFor(cover)}<button type="button" class="back" title="Back to the pressing Shuffle gave it" onclick={() => drawnPress(cover)}>Undo</button>{/if}
  <button type="button" class="next" onclick={() => anotherPress(cover)}>Another pressing</button>
</div>

<style>
  .this {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .what {
    display: grid;
    gap: 2px;
    flex: 1;
    min-width: 0;
  }
  .lbl {
    font-weight: 600;
  }
  .name {
    color: var(--set-said, var(--nib-muted));
    font-size: 0.89em;
  }
  button {
    flex: none;
    border: 0;
    font: 600 0.89em 'Manrope', sans-serif;
    cursor: pointer;
  }
  .next {
    padding: 9px 14px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass2);
    color: var(--nib-ink);
    transition: background 0.15s;
  }
  .next:hover {
    background: color-mix(in srgb, var(--nib-ink) 20%, transparent);
  }
  .back {
    padding: 9px 4px;
    background: none;
    color: color-mix(in srgb, var(--nib-brass) 82%, var(--nib-ink));
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
</style>
