<!--
  One setting in the Settings panel: its name, a row of choices (one picked, brass), and a line saying what the
  picked one does. A few short choices join into one bar; ones with a picture (`before`) are a grid of pictures. Every choice in the panel is one of these, so they all look and work alike (← → between them).
-->
<script lang="ts" generics="T extends string">
  import type { Snippet } from 'svelte';

  let {
    label,
    options,
    value,
    onpick,
    hint = '',
    extra,
    before,
  }: {
    label: string;
    options: readonly (readonly [T, string])[];
    value: T;
    onpick: (v: T) => void;
    hint?: string;
    /** shown after the chips: a colour well, a small record… */
    extra?: Snippet;
    /** drawn in a chip before its name */
    before?: Snippet<[T]>;
  } = $props();

  /** few and short enough to stand side by side in the panel */
  const joined = $derived(!before && !extra && options.length <= 4 && options.reduce((n, [, name]) => n + name.length + 4, 0) <= 66);

  function onkeydown(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = options.findIndex(([v]) => v === value);
    const next = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]![0];
    onpick(next);
    void Promise.resolve().then(() => (e.currentTarget as HTMLElement | null)?.parentElement?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }
</script>

<div class="field" class:beside={joined} class:plain={!hint}>
  <span class="lbl">{label}</span>
  <div class="chips" class:joined class:pics={!!before} role="radiogroup" aria-label={label}>
    {#each options as [v, name] (v)}
      <button type="button" role="radio" aria-checked={value === v} tabindex={value === v ? 0 : -1} onclick={() => onpick(v)} {onkeydown}>{@render before?.(v)}{name}</button>
    {/each}
    {@render extra?.()}
  </div>
  {#if hint}<small>{hint}</small>{/if}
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
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .chips button {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 7px 13px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    font: 600 0.9em 'Manrope', sans-serif;
    cursor: pointer;
  }
  .chips button:hover {
    background: var(--nib-glass2);
  }
  .chips button[aria-checked='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  .chips button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  /* one bar, the picked one raised in it */
  .joined {
    gap: 2px;
    padding: 3px;
    border-radius: var(--sk-row-r, 12px);
    background: var(--nib-glass);
  }
  .joined button {
    flex: 1 1 auto;
    min-width: 0;
    padding: 9px 8px;
    border-color: transparent;
    border-radius: var(--sk-row-r, 9px);
    background: none;
    color: var(--set-said, var(--nib-muted));
    text-align: center;
    white-space: nowrap;
    transition:
      background 0.15s,
      color 0.15s;
  }
  .joined button:hover {
    color: var(--nib-ink);
  }
  .joined button[aria-checked='true'] {
    color: var(--nib-ink);
  }
  /* pictures, the name under each */
  .pics {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(5.4em, 1fr));
    gap: 4px;
  }
  .pics button {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 6px 2px 6px;
    border-color: transparent;
    border-radius: var(--sk-row-r, 12px);
    background: none;
    font-size: 0.84em;
    line-height: 1.25;
    text-align: center;
  }
  small {
    text-wrap: pretty;
    color: var(--set-said, var(--nib-muted));
    font-size: 0.89em;
    line-height: 1.45;
  }
  /* (room enough, in Settings: the name and what it does to the left, the bar to the right, one under the other all the
     way down) */
  @container setting (min-width: 640px) {
    .beside {
      display: grid;
      grid-template: 'name bar' auto 'said bar' auto / minmax(0, 1fr) minmax(0, 400px);
      gap: 3px 28px;
      align-items: center;
    }
    .beside .lbl {
      grid-area: name;
    }
    .beside.plain {
      grid-template: 'name bar' auto / minmax(0, 1fr) minmax(0, 400px);
    }
    .beside small {
      grid-area: said;
    }
    .beside .chips {
      grid-area: bar;
    }
  }
</style>
