<!--
  Two settings, one for playlists and one for albums, and the link between them that keeps the two the same. Pressed again, each
  has its own.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { on, onflip, children }: { on: boolean; onflip: (on: boolean) => void; children: Snippet } = $props();
</script>

<div class="rows" class:linked={on}>
  {@render children()}
  <button type="button" class="tie" aria-pressed={on} aria-label="Keep playlists and albums the same" title={on ? 'Kept the same. Press to set each on its own.' : 'Keep playlists and albums the same'} onclick={() => onflip(!on)}><Icon name="link" size={15} /></button>
</div>

<style>
  /* two settings, the playlists' and the albums', and between them the link that keeps them the same: a line joins it to both while it does */
  .rows {
    position: relative;
    display: grid;
    gap: 20px;
  }
  .rows > :global(.field) {
    margin-right: 52px;
  }
  .rows::after {
    content: '';
    position: absolute;
    top: 68px;
    right: 34px;
    bottom: 32px;
    width: 14px;
    border: solid var(--nib-brass);
    border-width: 1.5px 1.5px 1.5px 0;
    border-radius: 0 10px 10px 0;
    opacity: 0;
    transform: scaleY(0.4);
    transition:
      opacity 0.2s,
      transform 0.4s cubic-bezier(0.3, 1.4, 0.5, 1);
    pointer-events: none;
  }
  .rows.linked::after {
    opacity: 1;
    transform: none;
  }
  .tie {
    position: absolute;
    z-index: 1;
    top: calc(50% + 12px);
    right: 17px;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    margin-top: -17px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--nib-ink) 7%, transparent);
    box-shadow: inset 0 0 0 1px var(--nib-line);
    color: var(--nib-muted);
    cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }
  .tie:hover {
    color: var(--nib-ink);
  }
  .tie[aria-pressed='true'] {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .tie:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
</style>
