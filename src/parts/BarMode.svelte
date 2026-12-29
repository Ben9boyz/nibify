<!--
  In Spotify's bottom bar, beside the lock (BarTools): whether you listen Free or in Intentional, seen at a glance, and
  one press for the other, nothing need be playing. For now, as the sidebar's choice is: Settings → Player says what Spotify
  opens in. What the change means shows over it for a moment. Free isn't taken while a lock holds: the lock says so.
-->
<script lang="ts">
  import { locks, setMode } from '../lib/lock.svelte';
  import { settings } from '../lib/settings.svelte';

  const on = $derived(locks.mode === 'intentional');
  const means = $derived(
    !on ? 'Free: everything just plays.' : settings.lockAsk === 'popup' ? 'Intentional: you’re asked how to listen as you play an album.' : 'Intentional: once an album plays, the lock asks if you want it.',
  );
  let told = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(timer));
  function turn(): void {
    clearTimeout(timer);
    told = setMode(on ? 'free' : 'intentional', !on, true);
    timer = setTimeout(() => (told = false), 3200);
  }
</script>

<span class="hold">
  <button type="button" class="nib-bar-mode" class:on role="switch" aria-checked={on} aria-label="Intentional listening" title={on ? 'Intentional is on. Press to listen free' : 'Listening free. Press for Intentional'} onclick={turn}>
    <!-- (a mark to aim at: its middle fills in as you aim) -->
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.6" /><circle class="mid" cx="12" cy="12" r="4.2" /></svg>
  </button>
  {#if told}<span class="said" role="status">{means}</span>{/if}
</span>

<style>
  .hold {
    position: relative;
    display: inline-flex;
  }
  /* (round and muted until hovered, as the theme makes Spotify's own buttons here: nibify.css) */
  button {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
    cursor: pointer;
  }
  button:hover {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  svg {
    stroke: currentColor;
    stroke-width: 2;
  }
  .mid {
    fill: currentColor;
    stroke: none;
    scale: 0.32;
    transform-origin: center;
    transition: scale 0.28s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  /* (on the icon itself: the theme colours the bar's buttons) */
  .on svg {
    color: var(--nib-brass);
  }
  .on .mid {
    scale: 1;
  }
  .said {
    position: absolute;
    z-index: 5;
    bottom: calc(100% + 14px);
    left: 50%;
    width: max-content;
    max-width: 270px;
    padding: 11px 15px;
    border-radius: 14px;
    background: var(--nib-raised);
    color: var(--nib-ink);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 14px 30px -12px color-mix(in srgb, var(--nib-shadow) 70%, transparent);
    font: 500 13px/1.45 'Manrope', sans-serif;
    text-wrap: pretty;
    pointer-events: none;
    transform: translateX(-50%);
  }
  @media (prefers-reduced-motion: reduce) {
    .mid {
      transition: none;
    }
  }
</style>
