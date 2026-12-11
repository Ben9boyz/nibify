<!--
  A small note that Nibify loaded: a record rolls in at the bottom right, then leaves.
  The first Svelte part in Spotify. It proves the build; the sidebar (#3) replaces it.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';

  let { staysMs = 4000 }: { staysMs?: number } = $props();
  let here = $state(true);

  onMount(() => {
    const t = setTimeout(() => (here = false), staysMs);
    return () => clearTimeout(t);
  });
</script>

{#if here}
  <div class="arrival" role="status" transition:fly={{ x: 120, duration: 600 }}>
    <span class="record" aria-hidden="true"></span>
    <span>nibify is in the room</span>
  </div>
{/if}

<style>
  .arrival {
    position: fixed;
    right: 24px;
    bottom: 24px;
    z-index: 9999;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px 8px 8px;
    border-radius: 999px;
    background: var(--nib-surface, rgba(20, 20, 20, 0.92));
    color: var(--nib-ink, #f4efe6);
    font: 600 13px/1 system-ui, sans-serif;
    letter-spacing: 0.02em;
    pointer-events: none;
  }
  /* Grooves and a label: a record, whatever the room colour. */
  .record {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background:
      radial-gradient(circle, #e8b04a 0 22%, transparent 23%),
      repeating-radial-gradient(circle, #111 0 1.5px, #2a2a2a 1.5px 3px);
    animation: spin 1.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
