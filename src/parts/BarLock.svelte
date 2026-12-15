<!--
  In Spotify's bottom bar, in both Spotify modes (#17), beside the turntable (BarTools): the lock, as the sidebar's lock chip
  does it: open while nothing is locked, closed while a lock holds. Its menu locks the record playing; held, a press says what the lock is doing; with the lock asked after it
  starts, it asks. In Free too: a lock chosen there switches to Intentional, where locks hold. What the lock says (a
  refused skip) shows over it for a moment.
-->
<script lang="ts">
  import { heldText, isOn, lockStatus } from '../lib/lock';
  import { lockableNow, lockMenu, locks } from '../lib/lock.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Menu, { type MenuEntry } from './Menu.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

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

  let lockButton = $state<HTMLElement>();
  let menu = $state<{ title: string; entries: MenuEntry[]; empty: string } | null>(null);

  function openLock(): void {
    if (menu) return void (menu = null);
    if (locked) return say(lockStatus(locks.lock!, locks.now));
    menu = lockMenu(!!lockableNow(spotify.nowPlaying()), { asking, failed: say });
  }
  const lockLabel = $derived(locked ? `Locked. ${heldText(locks.lock!, locks.now)}` : asking ? `Lock ${locks.ask!.name}?` : 'Lock this record');
</script>

<span class="lock">
  <button
    type="button"
    class="nib-bar-lock"
    class:on={locked}
    class:asking
    class:open={!!menu}
    bind:this={lockButton}
    aria-pressed={locked}
    aria-label={lockLabel}
    aria-haspopup={locked ? undefined : 'menu'}
    title={lockLabel}
    onclick={openLock}><Icon name={locked ? 'lock' : 'open'} size={16} /></button
  >
  {#if said}<span class="said" role="status">{said}</span>{/if}
  {#if menu}
    <Menu title={menu.title} entries={menu.entries} empty={menu.empty} anchor={lockButton ?? null} onclose={() => (menu = null)} />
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
