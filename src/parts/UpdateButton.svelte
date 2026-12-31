<!--
  "Update nibify" in the top bar, there only once something newer has been fetched (lib/update). One press: the window begins
  over with it. What's new is said as it's pointed at.
-->
<script lang="ts">
  import { update, updateNow } from '../lib/update.svelte';
  import Icon from './Icon.svelte';

  let { go = updateNow }: { go?: () => void } = $props();

  const MOST = 5;
  const news = $derived([...update.news.slice(0, MOST), ...(update.news.length > MOST ? [`and ${update.news.length - MOST} more`] : [])].join('\n'));
</script>

{#if update.news.length}
  <button class="update" type="button" disabled={update.busy} title={`Update nibify. What’s new:\n${news}`} onclick={() => go()}><Icon name="update" size={17} />{update.busy ? 'Updating' : `Update to ${update.version || 'the newest'}`}</button>
{/if}

<style>
  .update {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 40px;
    padding: 0 17px 0 13px;
    border: 0;
    border-radius: 999px;
    background: var(--nib-brass);
    color: var(--nib-on-brass);
    font: 700 13px/1 'Manrope', sans-serif;
    white-space: nowrap;
    cursor: pointer;
    transition: filter 0.2s;
  }
  .update:hover {
    filter: brightness(1.08);
  }
  .update:disabled {
    cursor: default;
    opacity: 0.75;
  }
</style>
