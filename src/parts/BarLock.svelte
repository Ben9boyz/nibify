<!--
  In Spotify's bottom bar, in both Spotify modes (#17), beside the turntable (BarTools): the lock. An open padlock while
  nothing is locked: pressed, it opens the lock dialog (the pop-up's lock half, StartSheet) for the record playing. A
  closed one while a lock holds: pressed, it says what the lock is doing. With the lock asked after it starts, it glows,
  asking. In Free too: a lock chosen there switches to Intentional, where locks hold. What the lock says (a refused
  skip) shows over it for a moment. On its corner: Free or Intentional (BarMode).
-->
<script lang="ts">
  import { heldText, isOn, lockLeft, lockStatus } from '../lib/lock';
  import { askToLock, locks } from '../lib/lock.svelte';
  import { settings } from '../lib/settings.svelte';
  import BarMode from './BarMode.svelte';

  const locked = $derived(isOn(locks.lock, locks.now));
  const asking = $derived(!locked && !!locks.ask);
  let held = $state('');
  let heldTimer: ReturnType<typeof setTimeout> | undefined;
  const say = (text: string) => {
    held = text;
    clearTimeout(heldTimer);
    heldTimer = setTimeout(() => (held = ''), 4000);
  };
  const said = $derived(held || locks.said);

  function openLock(): void {
    if (locked) return say(lockStatus(locks.lock!, locks.now));
    if (!askToLock()) say(settings.lockPlaylists ? 'Play an album or a playlist, then lock it.' : 'Play an album, then lock it.');
  }
  /** the ring round it: what's left of the lock */
  const RING = 2 * Math.PI * 15;
  const left = $derived(locked ? lockLeft(locks.lock!, locks.now) : 0);
  // (a refused skip: it shakes its head)
  let button: HTMLButtonElement;
  let shook = locks.shake;
  $effect(() => {
    if (locks.shake === shook) return;
    shook = locks.shake;
    if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    button.animate?.([0, -4, 4, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: 'ease-out' });
  });
  const lockLabel = $derived(locked ? `Locked. ${heldText(locks.lock!, locks.now)}` : asking ? `Lock ${locks.ask!.name}?` : 'Lock this record');
</script>

<span class="lock">
  <button
    type="button"
    class="nib-bar-lock"
    class:on={locked}
    class:asking
    class:open={!!locks.sheet}
    aria-pressed={locked}
    aria-label={lockLabel}
    aria-haspopup={locked ? undefined : 'dialog'}
    title={lockLabel}
    bind:this={button}
    onclick={openLock}
  >
    {#if locked}<svg class="ring" viewBox="0 0 34 34" fill="none" aria-hidden="true"><circle cx="17" cy="17" r="15" /><circle class="left" cx="17" cy="17" r="15" style:stroke-dasharray="{RING * left} {RING}" /></svg>{/if}
    <!-- (one padlock, whose shackle drops shut) -->
    <svg class="pad" viewBox="0 0 24 24" fill="none" width="16" height="16" aria-hidden="true"><path class="shackle" d="M8 11.5V8a4 4 0 0 1 8 0v3.5" /><rect x="5" y="10.5" width="14" height="10" rx="2.4" /></svg>
  </button>
  <BarMode />
  {#if said}
    <span class="said" class:on={locked} role="status">{said}</span>
  {/if}
</span>

<style>
  .lock {
    position: relative;
    display: inline-flex;
    align-items: center;
  }
  /* (round and muted until hovered, as the theme makes Spotify's own buttons here: nibify.css) */
  button {
    position: relative;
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
  button:hover,
  button.open {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .pad {
    overflow: visible;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .pad rect {
    transition: fill 0.2s 0.12s;
  }
  /* open: lifted and swung to one side; it drops shut with a small bounce */
  .shackle {
    transform: translateY(-2.6px) rotate(-14deg);
    transform-origin: 16px 11px;
    transition: transform 0.42s cubic-bezier(0.3, 1.7, 0.5, 1);
  }
  button.open .shackle,
  .on .shackle {
    transform: none;
  }
  .nib-bar-lock.on {
    color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 12%, transparent);
  }
  /* (on the padlock itself: the theme colours the bar's buttons) */
  .on .pad,
  .asking .pad {
    color: var(--nib-brass);
  }
  .on .pad rect {
    fill: currentColor;
  }
  /* what's left of the lock, round it, running out clockwise */
  .ring {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 1.75;
    transform: rotate(-90deg);
    pointer-events: none;
  }
  .ring circle {
    stroke: color-mix(in srgb, var(--nib-brass) 24%, transparent);
  }
  .ring .left {
    stroke: var(--nib-brass);
    stroke-linecap: round;
  }
  /* asked after it starts: the lock glows, asking */
  .nib-bar-lock.asking {
    color: var(--nib-brass);
  }
  .nib-bar-lock.asking::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--nib-brass) 26%, transparent);
    animation: ask 1.6s ease-in-out infinite alternate;
  }
  @keyframes ask {
    from {
      opacity: 0;
      transform: scale(0.8);
    }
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
    animation: said 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .said::after {
    content: '';
    position: absolute;
    top: 100%;
    left: 50%;
    width: 12px;
    height: 6px;
    margin-left: -6px;
    background: var(--nib-raised);
    clip-path: polygon(0 0, 100% 0, 50% 100%);
  }
  @keyframes said {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .nib-bar-lock.asking::before,
    .said {
      animation: none;
    }
    .shackle,
    .pad rect {
      transition: none;
    }
  }
</style>
