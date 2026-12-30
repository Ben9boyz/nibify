<!--
  A setting by a slider: its name, what it stands at, and, once it's been moved off what it comes with, a way back.
-->
<script lang="ts">
  import Icon from './Icon.svelte';

  let { label, value, min, max, step = 1, said, auto = false, onset, onplain = null }: { label: string; value: number; min: number; max: number; step?: number; said: string; /** as its part has it: not a number of yours */ auto?: boolean; onset: (n: number) => void; onplain?: (() => void) | null } = $props();

  /** dragged, it changes the whole window: the first at once, then no more than one for each frame, the last one always */
  let next: number | null = null;
  let waiting = false;
  function turn(n: number): void {
    next = n;
    if (waiting) return;
    waiting = true;
    onset(n);
    next = null;
    requestAnimationFrame(() => {
      waiting = false;
      if (next !== null) turn(next);
    });
  }
</script>

<div class="dial" class:auto>
  <span class="top">
    <span class="lbl">{label}</span>
    <span class="val">{said}{#if onplain}<button type="button" aria-label="{label}: back to auto" title="Back to auto" onclick={onplain}><Icon name="repeat" size={14} /></button>{/if}</span>
  </span>
  <input type="range" {min} {max} {step} aria-label={label} aria-valuetext={said} {value} style:--done="{((value - min) / (max - min)) * 100}%" oninput={(e) => turn(Number(e.currentTarget.value))} />
</div>

<style>
  .dial {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 26px;
  }
  .lbl {
    font-weight: 600;
  }
  .val {
    white-space: nowrap;
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--set-said, var(--nib-muted));
    font-size: 14.5px;
    font-variant-numeric: tabular-nums;
  }
  button {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--nib-glass);
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  button:hover {
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  /* (as the player's own lines) */
  input {
    width: 100%;
    height: 20px;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 4px;
    background: linear-gradient(90deg, var(--nib-brass) var(--done), color-mix(in srgb, var(--nib-ink) 14%, transparent) var(--done));
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 16px;
    margin-top: -6px;
    border-radius: 50%;
    background: var(--nib-ink);
    box-shadow: 0 1px 4px color-mix(in srgb, var(--nib-shadow) 60%, transparent);
  }
  .auto input::-webkit-slider-runnable-track {
    background: color-mix(in srgb, var(--nib-ink) 14%, transparent);
  }
  .auto input::-webkit-slider-thumb {
    background: color-mix(in srgb, var(--nib-ink) 55%, var(--nib-panel));
  }
  input:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
    border-radius: 6px;
  }
</style>
