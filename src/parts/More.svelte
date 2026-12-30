<!--
  A row in Settings that opens to what is behind it: the choices seldom touched, or one place's keys. What's in it is only
  made once it's opened.  It stands in a section, and its rows are that card's own.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { label, children }: { label: string; children: Snippet } = $props();

  let open = $state(false);
</script>

<button type="button" class="fold" aria-expanded={open} onclick={() => (open = !open)}><span>{label}</span><span class="tip" class:open aria-hidden="true"><Icon name="forward" size={14} /></span></button>
{#if open}{@render children()}{/if}

<style>
  .fold {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: 600 1em/1.4 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  .fold:hover {
    color: var(--nib-brass);
  }
  .fold:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -3px;
    border-radius: var(--sk-row-r, 12px);
  }
  .tip {
    display: grid;
    color: var(--set-said, var(--nib-muted));
    transition: rotate 0.18s ease;
    rotate: 90deg;
  }
  .tip.open {
    rotate: -90deg;
  }
  @media (prefers-reduced-motion: reduce) {
    .tip {
      transition: none;
    }
  }
</style>
