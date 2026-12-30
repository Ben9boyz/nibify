<!--
  A switch in Settings: its name (and a word on what it does) on the left, a little record that slides over and
  lights up brass on the right. As the 2D and 3D sides' switches look (Settings.svelte).
-->
<script lang="ts">
  let { label, hint = '', on, onflip }: { label: string; hint?: string; on: boolean; onflip: (on: boolean) => void } = $props();
</script>

<div class="row">
  <span class="txt"><span class="lbl">{label}</span>{#if hint}<small>{hint}</small>{/if}</span>
  <button type="button" role="switch" class="sw" aria-checked={on} aria-label={label} onclick={() => onflip(!on)}><span></span></button>
</div>

<style>
  .row {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 28px;
  }
  .txt {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .lbl {
    font-weight: 600;
  }
  small {
    text-wrap: pretty;
    color: var(--set-said, var(--nib-muted));
    font-size: 0.89em;
    line-height: 1.45;
  }
  /* (the whole row presses it) */
  .sw::before {
    content: '';
    position: absolute;
    inset: -10px -12px -10px -400px;
  }
  .row {
    overflow: clip;
    overflow-clip-margin: 12px;
  }
  .row:hover .sw {
    background: var(--nib-glass2);
  }
  .sw:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .sw {
    flex: none;
    position: relative;
    width: 50px;
    height: 28px;
    border-radius: 999px;
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    padding: 0;
    cursor: pointer;
  }
  .sw span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: radial-gradient(circle, var(--nib-panel) 0 22%, var(--nib-muted) 24% 100%);
    transition:
      transform 0.25s ease,
      background 0.25s;
  }
  .sw[aria-checked='true'],
  .row:hover .sw[aria-checked='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 30%, transparent);
  }
  .sw[aria-checked='true'] span {
    transform: translateX(22px) rotate(180deg);
    background: radial-gradient(circle, var(--nib-panel) 0 22%, var(--nib-brass) 24% 100%);
  }
  @media (prefers-reduced-motion: reduce) {
    .sw span {
      transition: none;
    }
  }
</style>
