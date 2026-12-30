<!--
  How settings lie: each heading (a section's h4), and its settings in a card, a hairline between them. In the Settings
  panel and the first-start setup. Children are <section>s.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<div class="groove">{@render children()}</div>

<style>
  .groove {
    display: flex;
    flex-direction: column;
    animation: drop 0.25s ease-out;
  }
  @keyframes drop {
    from {
      opacity: 0;
    }
  }
  /* each heading, and its settings in a card, a hairline between them */
  .groove :global(section) {
    display: flex;
    flex-direction: column;
    padding-top: 30px;
  }
  .groove :global(section:first-child) {
    padding-top: 2px;
  }
  .groove :global(section > :not(h4)) {
    padding: 18px 22px;
    border: 0 solid var(--nib-line);
    border-width: 0 1px 1px;
    background: color-mix(in srgb, var(--nib-ink) 3%, transparent);
  }
  /* (a theme may have each corner its own: the size is given whole, and those inside the group are flattened after) */
  .groove :global(section > :nth-child(2)) {
    border-top-width: 1px;
    border-radius: var(--sk-row-r, 14px);
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
  .groove :global(section > :last-child) {
    border-radius: var(--sk-row-r, 14px);
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }
  .groove :global(section > :nth-child(2):last-child) {
    border-radius: var(--sk-row-r, 14px);
  }
  /* (a card with no heading over it) */
  .groove :global(.bare > :first-child) {
    border-top-width: 1px;
    border-radius: var(--sk-row-r, 14px);
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
  .groove :global(.bare > :nth-child(2)) {
    border-top-width: 0;
    border-radius: 0;
  }
  .groove :global(.bare > :nth-child(2):last-child) {
    border-radius: var(--sk-row-r, 14px);
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }
  .groove :global(.bare > :only-child) {
    border-radius: var(--sk-row-r, 14px);
  }
  .groove :global(h4) {
    margin: 0 0 12px 2px;
    color: var(--nib-ink);
    font: var(--sk-weight, 500) 23px/1.2 var(--nib-display, 'Fraunces'), serif;
  }
  @media (prefers-reduced-motion: reduce) {
    .groove {
      animation: none;
    }
  }
</style>
