<!--
  In Spotify's bottom bar, in both Spotify modes (#17): the turntable, where Spotify's Lyrics button was, opens
  nibify's full screen, which has the words; the lock beside it, in Intentional only, as the sidebar's lock chip
  does it: its menu locks the record playing; held, it shows so and says for how long; with the lock asked after it
  starts, it asks. What the lock says (a refused skip) shows over it for a moment.
-->
<script lang="ts">
  import { openFullScreen } from '../lib/fullscreen';
  import { heldText, isOn, MINUTES } from '../lib/lock';
  import { lockableNow, locks, lockNow, notNow } from '../lib/lock.svelte';
  import { settings } from '../lib/settings.svelte';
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
    if (locked) return say(heldText(locks.lock!, locks.now));
    const lockIt = (choice: 'album' | 'time', mins?: (typeof MINUTES)[number]) => () =>
      void lockNow(choice, mins).then((ok) => !ok && say("Spotify didn't give the album's songs. Try again."));
    const fromAlbum = !!lockableNow(spotify.nowPlaying());
    const whole = locks.ask?.source === 'playlist' ? 'The whole playlist' : 'The whole record';
    menu = {
      title: asking ? `Lock ${locks.ask!.name}?` : 'Lock this record',
      empty: settings.lockPlaylists ? 'Play an album or a playlist, then lock it.' : 'Play an album, then lock it.',
      entries: fromAlbum
        ? [
            { label: whole, icon: 'lock', run: lockIt('album') },
            ...MINUTES.map((m, i) => ({ label: `For ${m} min`, separated: i === 0, run: lockIt('time', m) })),
            ...(asking ? [{ label: 'Not now', separated: true, run: notNow }] : []),
          ]
        : [],
    };
  }
  const lockLabel = $derived(locked ? `Locked. ${heldText(locks.lock!, locks.now)}` : asking ? `Lock ${locks.ask!.name}?` : 'Lock this record');
</script>

<span class="tools">
  <button type="button" class="nib-bar-turntable" aria-label="Full-screen turntable" title="Full screen, with the words" onclick={() => openFullScreen()}><Icon name="turntable" size={16} /></button>
  {#if locks.mode === 'intentional'}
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
      onclick={openLock}><Icon name="lock" size={16} /></button
    >
  {/if}
  {#if said}<span class="said" role="status">{said}</span>{/if}
  {#if menu}
    <Menu title={menu.title} entries={menu.entries} empty={menu.empty} anchor={lockButton ?? null} onclose={() => (menu = null)} />
  {/if}
</span>

<style>
  .tools {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 4px;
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
