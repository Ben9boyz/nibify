<!--
  A setting that is several things to have or leave out: its name, and each of them to press on or off (Settings → 2D's
  Columns). Looks as Chips.svelte's choices do, a ✓ on the ones that are on.
-->
<script lang="ts" generics="T extends string">
  import Icon from './Icon.svelte';

  let { label, options, off, onflip }: { label: string; options: readonly (readonly [T, string])[]; off: readonly string[]; onflip: (v: T) => void } = $props();
</script>

<div class="field">
  <span class="lbl">{label}</span>
  <div class="ticks" role="group" aria-label={label}>
    {#each options as [v, name] (v)}
      <button type="button" aria-pressed={!off.includes(v)} onclick={() => onflip(v)}><Icon name={off.includes(v) ? 'plus' : 'check'} size={13} />{name}</button>
    {/each}
  </div>
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .lbl {
    font-weight: 600;
  }
  .ticks {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 13px 7px 10px;
    border: 1px solid var(--nib-line);
    border-radius: 999px;
    background: none;
    color: var(--set-said, var(--nib-muted));
    font: 600 0.9em 'Manrope', sans-serif;
    cursor: pointer;
    transition:
      background 0.15s,
      color 0.15s;
  }
  button:hover {
    color: var(--nib-ink);
  }
  button[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
    color: var(--nib-ink);
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
</style>
