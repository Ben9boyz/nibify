<!--
  In Spotify's bottom bar, in both Spotify modes (#17), beside the turntable (BarTools): the lock. An open padlock while
  nothing is locked: pressed, it opens the lock dialog (the pop-up's lock half, StartSheet) for the record playing. A
  closed one while a lock holds: pressed, it says what the lock is doing. With the lock asked after it starts, it glows,
  asking. In Free too: a lock chosen there switches to Intentional, where locks hold. What the lock says (a refused
  skip) shows over it for a moment.
-->
<script lang="ts">
  import { heldText, isOn, lockStatus } from '../lib/lock';
  import { askToLock, locks } from '../lib/lock.svelte';
  import { settings } from '../lib/settings.svelte';
  import Icon from './Icon.svelte';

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
    onclick={openLock}><Icon name={locked ? 'lock' : 'open'} size={16} /></button
  >
  {#if said}<span class="said" role="status">{said}</span>{/if}
</span>

<style>
  .lock {
    position: relative;
    display: inline-flex;
    align-items: center;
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
  button:hover,
  button.open {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  .nib-bar-lock.on {
    color: var(--nib-brass);
    box-shadow: inset 0 0 0 1px var(--nib-brass);
  }
  /* asked after it starts: the lock glows, asking */
  .nib-bar-lock.asking {
    color: var(--nib-brass);
    animation: ask 1.6s ease-in-out infinite;
  }
  @keyframes ask {
    50% {
      background: color-mix(in srgb, var(--nib-brass) 22%, transparent);
    }
  }
  .said {
    position: absolute;
    bottom: calc(100% + 10px);
    right: 0;
    width: max-content;
    max-width: 280px;
    padding: 6px 10px;
    border: 1px solid var(--nib-line);
    border-radius: 10px;
    background: var(--nib-panel);
    color: var(--nib-brass);
    font: italic 400 13px 'Fraunces', serif;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .nib-bar-lock.asking {
      animation: none;
    }
  }
</style>
