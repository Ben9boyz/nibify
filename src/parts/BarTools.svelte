<!--
  In Spotify's bottom bar, when it is the player: what the sidebar's header holds, the 2D/3D switch and ⚙ Tune the
  room, which opens above the bar.
-->
<script lang="ts">
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import TuneRoom from './TuneRoom.svelte';
  import ViewSwitch from './ViewSwitch.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  let tuning = $state(false);
  let gear = $state<HTMLButtonElement>();
  const close = () => {
    tuning = false;
    gear?.focus();
  };
</script>

<span class="nib-bar-tools">
  <ViewSwitch {spotify} />
  <button class="gear" type="button" bind:this={gear} onclick={() => (tuning = !tuning)} aria-label="Tune the room" aria-expanded={tuning} aria-controls="tune-room" title="Tune the room"><Icon name="tune" size={17} /></button>
</span>
{#if tuning}
  <div class="pop"><TuneRoom onclose={close} /></div>
{/if}

<style>
  .nib-bar-tools {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-right: 8px;
    font: 14px 'Manrope', sans-serif;
  }
  .gear {
    width: 32px;
    height: 32px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .gear:hover,
  .gear[aria-expanded='true'] {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  /* Tune the room, opening above the bar at the right */
  .pop {
    position: fixed;
    right: 16px;
    bottom: 96px;
    z-index: 1000;
    width: 360px;
    height: min(440px, 70vh);
    border-radius: 14px;
    overflow: hidden;
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 24px 50px -20px color-mix(in srgb, var(--nib-shade) 75%, transparent);
  }
</style>
