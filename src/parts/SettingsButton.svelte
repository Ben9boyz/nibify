<!--
  "Update nibify" when there's a newer one, TAKANAKA and the one ⚙, in Spotify's top bar by the profile (settingsButton.ts). It opens Settings over all of the window;
  Esc or ✕ closes it, and the focus goes back to ⚙.
-->
<script lang="ts">
  import { flushSync } from 'svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Settings from './Settings.svelte';
  import Takanaka from './Takanaka.svelte';
  import UpdateButton from './UpdateButton.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  let open = $state(false);
  let gear = $state<HTMLButtonElement>();
  const close = () => {
    // (at once: ⚙ sleeps with the rest of the window until the panel is gone)
    flushSync(() => (open = false));
    gear?.focus();
  };
  /** out of the top bar, which sleeps meanwhile */
  const onTopOfAll = (el: HTMLElement) => {
    document.body.append(el);
    // (the top bar taken away under it leaves nothing of it standing)
    return () => el.remove();
  };
</script>

<span class="tools">
<UpdateButton {spotify} />
<Takanaka {spotify} />
<button
  class="gear nib-lens"
  type="button"
  bind:this={gear}
  onclick={() => (open = !open)}
  aria-label="Settings"
  aria-expanded={open}
  aria-controls="nibify-settings-panel"
  title="Settings"><Icon name="tune" size={20} /></button
>
</span>
{#if open}
  <div class="pop" {@attach onTopOfAll}><Settings {spotify} onclose={close} /></div>
{/if}

<style>
  .tools {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font: 14px 'Manrope', sans-serif;
  }
  .gear {
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 50%;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
    transition:
      transform 0.4s cubic-bezier(0.3, 1.5, 0.5, 1),
      background 0.2s;
  }
  .gear:hover {
    background: var(--nib-glass2);
  }
  .gear[aria-expanded='true'] {
    transform: rotate(90deg);
    color: var(--nib-brass);
  }
  /* (over the bar and full screen, under the setup and what nibify says) */
  .pop {
    position: fixed;
    inset: 0;
    z-index: 9200;
    -webkit-app-region: no-drag;
    animation: come 0.24s ease-out;
  }
  @keyframes come {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .gear,
    .pop {
      transition: none;
      animation: none;
    }
  }
</style>
