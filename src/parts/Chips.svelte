<!--
  One setting in the Settings panel: its name, a row of choices (one picked, brass), and a line saying what the
  picked one does. Every choice in the panel is one of these, so they all look and work alike (← → between them).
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

  function onkeydown(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = options.findIndex(([v]) => v === value);
    const next = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]![0];
    onpick(next);
    void Promise.resolve().then(() => (e.currentTarget as HTMLElement | null)?.parentElement?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }
</script>

<div class="field">
  <span class="lbl">{label}</span>
  <div class="chips" role="radiogroup" aria-label={label}>
    {#each options as [v, name] (v)}
      <button type="button" role="radio" aria-checked={value === v} tabindex={value === v ? 0 : -1} onclick={() => onpick(v)} {onkeydown} class:pic={!!before}>{@render before?.(v)}{name}</button>
    {/each}
    {@render extra?.()}
  </div>
  {#if hint}<small>{hint}</small>{/if}
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 8px;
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
    border-radius: 999px;
    font: 600 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .chips button.pic {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding-left: 6px;
  }
  .chips button:hover {
    background: var(--nib-glass2);
  }
  .chips button[aria-checked='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  small {
    color: var(--nib-muted);
    font-size: 12.5px;
    line-height: 1.35;
  }
</style>
