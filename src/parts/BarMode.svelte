<!--
  In Spotify's bottom bar, on the lock's top right corner as a notification sits (BarLock): whether you listen Free or in Intentional, seen at a glance, and
  one press for the other: lit in Intentional, an empty ring in Free, nothing need be playing. For now, as the sidebar's choice is: Settings → Player says what Spotify
  opens in. What the change means shows over it for a moment. Free isn't taken while a lock holds: the lock says so.
-->
<script lang="ts">
  import { locks, setMode } from '../lib/lock.svelte';
  import { settings } from '../lib/settings.svelte';

  const on = $derived(locks.mode === 'intentional');
  const means = $derived(
    !on ? 'Free: everything just plays.' : settings.lockAsk === 'popup' ? 'Intentional: you’re asked about the lock whenever you start an album.' : 'Intentional: once an album plays, the lock asks if you want it.',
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
    <i aria-hidden="true"></i>
  </button>
  {#if told}<span class="said" role="status">{means}</span>{/if}
</span>

<style>
  .hold {
    position: absolute;
    top: -3px;
    right: -3px;
    z-index: 2;
  }
  /* (more to press than is seen) */
  button {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 0;
  }
  i {
    box-sizing: border-box;
    width: 9px;
    height: 9px;
    border: 1.75px solid var(--nib-muted);
    border-radius: 50%;
    transition:
      scale 0.28s cubic-bezier(0.3, 1.6, 0.5, 1),
      background-color 0.16s,
      border-color 0.16s;
  }
  button:hover i {
    border-color: var(--nib-ink);
    scale: 1.3;
  }
  .on i,
  .on:hover i {
    border-color: var(--nib-brass);
    background: var(--nib-brass);
  }
  .said {
    position: absolute;
    z-index: 5;
    bottom: calc(100% + 14px);
    left: 50%;
    width: max-content;
    max-width: 270px;
    padding: 11px 15px;
    border-radius: var(--sk-row-r, 14px);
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
    i {
      transition: none;
    }
  }
</style>
