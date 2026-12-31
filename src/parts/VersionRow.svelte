<!--
  Settings → Help: which nibify this is, and "Check for updates" (lib/update). It looks by itself too, every half hour; with a
  newer one there the button updates, as the one in the top bar does.
-->
<script lang="ts">
  import { checkNow, update, updateNow } from '../lib/update.svelte';

  let { check = checkNow, go = updateNow }: { check?: typeof checkNow; go?: () => void } = $props();

  const SAID = {
    '': 'Nibify also checks by itself, every half hour.',
    checking: 'Checking…',
    new: 'There’s a newer version. Spotify’s window reloads with it.',
    newest: 'You have the newest version.',
    'given up': 'There’s a newer version, but it couldn’t start here. Copy a report above and paste it to Claude.',
    offline: 'Couldn’t check: you’re offline.',
    failed: 'Couldn’t check. Try again in a moment.',
  };
  let found = $state<keyof typeof SAID>('');
  const fresh = $derived(update.news.length > 0);
  const at = $derived(fresh ? 'new' : found);

  async function look(): Promise<void> {
    if (fresh) return go();
    if (found === 'checking') return;
    found = 'checking';
    found = await check();
  }
</script>

<div class="version">
  <span class="what" title={__NIB_BUILD__}>Nibify {__NIB_VERSION__}<small role="status">{SAID[at]}</small></span>
  <button type="button" aria-disabled={update.busy || at === 'checking'} onclick={look}>{update.busy ? 'Updating' : fresh ? `Update to ${update.version || 'the newest'}` : 'Check for updates'}</button>
</div>

<style>
  .version {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 28px;
  }
  .what {
    display: grid;
    gap: 3px;
    font-weight: 600;
  }
  .what small {
    color: var(--set-said, var(--nib-muted));
    font-size: 0.89em;
    font-weight: 500;
    line-height: 1.45;
  }
  .version button {
    flex: none;
    padding: 10px 18px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass2);
    color: var(--nib-ink);
    font: 600 0.9em 'Manrope', sans-serif;
    cursor: pointer;
    transition: background 0.15s;
  }
  .version button:hover {
    background: color-mix(in srgb, var(--nib-ink) 20%, transparent);
  }
  .version button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .version button[aria-disabled='true'] {
    opacity: 0.6;
    cursor: default;
  }
</style>
