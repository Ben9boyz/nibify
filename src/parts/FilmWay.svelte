<!--
  A music video plays in Spotify's own big view, which is smoother than anything nibify can lift out of it: nibify's full screen
  steps aside for it (FullScreen.svelte), and this is all that's left of it, over Spotify's view, there as the mouse moves: the
  way back to the record. Esc does the same.
-->
<script lang="ts">
  import { heldRoom } from '../lib/room.svelte';
  import Icon from './Icon.svelte';

  let { onoff }: { onoff: () => void } = $props();

  let over = $state<HTMLElement>();
  const onTop = () => {
    if (over?.matches(':popover-open')) over.hidePopover?.();
    over?.showPopover?.();
  };
  $effect(onTop);

  const REST_MS = 2200;
  let up = $state(true);
  let resting: ReturnType<typeof setTimeout> | undefined;
  const wake = (e?: Event) => {
    up = true;
    clearTimeout(resting);
    // (the mouse on it: it stays)
    if (!(e?.target instanceof Node && over?.contains(e.target))) resting = setTimeout(() => (up = false), REST_MS);
  };
  $effect(() => {
    wake();
    return () => clearTimeout(resting);
  });
  const held = Object.entries(heldRoom('dark'))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
</script>

<svelte:window onpointermovecapture={wake} />
<!-- (Spotify's video over the whole screen came to the top: over it again) -->
<svelte:document onfullscreenchange={onTop} />

<div class="way" class:up popover="manual" style={held} bind:this={over}>
  <button type="button" onclick={onoff} onfocus={wake} title="Turn the video off (Esc)"><Icon name="turntable" size={18} />Back to the record</button>
</div>

<style>
  .way {
    position: fixed;
    inset: 76px auto auto 50%;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: visible;
    background: none;
    visibility: visible;
    translate: -50% 0;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.35s ease;
  }
  .way.up {
    opacity: 1;
    pointer-events: auto;
    transition-duration: 0.18s;
  }
  .way button {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    height: 44px;
    padding: 0 20px 0 16px;
    border: 1px solid color-mix(in srgb, var(--nib-ink) 16%, transparent);
    border-radius: var(--sk-pill-r, 999px);
    background: color-mix(in srgb, var(--nib-panel) 90%, transparent);
    box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.7);
    color: var(--nib-ink);
    font: 600 15px/1 'Manrope', system-ui, sans-serif;
    cursor: pointer;
    transition: background-color 140ms;
  }
  .way button:hover {
    background: var(--nib-raised);
  }
  .way button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
  }
</style>
