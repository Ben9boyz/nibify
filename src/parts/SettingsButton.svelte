<!--
  The 2D/3D switch and the one ⚙, in Spotify's top bar by the profile (settingsButton.ts). It turns a quarter as the panel opens under it;
  Esc, ✕ or a click elsewhere closes it, and the focus goes back to ⚙.
-->
<script lang="ts">
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Settings from './Settings.svelte';
  import Takanaka from './Takanaka.svelte';
  import ViewSwitch from './ViewSwitch.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  let open = $state(false);
  let gear = $state<HTMLButtonElement>();
  let pop = $state<HTMLElement>();
  const close = () => {
    open = false;
    gear?.focus();
  };
  function onpointerdown(e: PointerEvent): void {
    const t = e.target as Node;
    if (open && !pop?.contains(t) && !gear?.contains(t)) open = false;
  }
</script>

<svelte:window {onpointerdown} />

<span class="tools">
<ViewSwitch {spotify} />
<Takanaka {spotify} />
<button
  class="gear"
  type="button"
  bind:this={gear}
  onclick={() => (open = !open)}
  aria-label="Settings"
  aria-expanded={open}
  aria-controls="nibify-settings-panel"
  title="Settings"><Icon name="tune" size={18} /></button
>
</span>
{#if open}
  <div class="pop" bind:this={pop}><Settings {spotify} onclose={close} /></div>
{/if}

<style>
  .tools {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font: 14px 'Manrope', sans-serif;
  }
  .gear {
    width: 32px;
    height: 32px;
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
  /* the panel, hanging from the top bar at the right: large, so nothing in it is crammed */
  .pop {
    position: fixed;
    top: 60px;
    right: 12px;
    z-index: 1000;
    width: min(900px, calc(100vw - 24px));
    /* (the same height on every side, so nothing jumps) */
    height: min(1120px, calc(100vh - 72px));
    border-radius: 16px;
    overflow: hidden;
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 30px 60px -24px color-mix(in srgb, var(--nib-shadow) 80%, transparent);
    animation: hang 0.28s cubic-bezier(0.3, 1.3, 0.5, 1);
    transform-origin: top right;
  }
  @keyframes hang {
    from {
      opacity: 0;
      transform: translateY(-8px) scale(0.97);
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
