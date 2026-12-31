<!--
  The sleep timer's moon, in the bottom bar and the sidebar: pressed, a menu of when the music stops (lib/sleep.svelte.ts);
  set, it lights up with the minutes left.
-->
<script lang="ts">
  import { recordOn, sleep, sleepIn, sleepOff, sleepSaid, sleepText, SLEEP_MINUTES } from '../lib/sleep.svelte';
  import Icon from './Icon.svelte';
  import Menu, { type MenuEntry } from './Menu.svelte';

  let { class: cls = '' }: { class?: string } = $props();

  let button = $state<HTMLButtonElement>();
  let open = $state(false);
  const on = $derived(sleep.at !== null);
  const entries = $derived<MenuEntry[]>([
    { label: 'When this song ends', icon: 'moon', run: () => sleepIn('song') },
    // (only with an album on: a playlist goes over into Spotify's own picks without saying so)
    ...(open && recordOn() ? [{ label: 'When this record ends', icon: 'turntable', run: () => sleepIn('record') } satisfies MenuEntry] : []),
    ...SLEEP_MINUTES.map((m, i): MenuEntry => ({ label: m === 60 ? 'In 1 hour' : `In ${m} minutes`, icon: 'clock', separated: i === 0, run: () => sleepIn(m) })),
    ...(on ? [{ label: 'Turn it off', icon: 'x', separated: true, run: sleepOff } satisfies MenuEntry] : []),
  ]);
  /** (the menu goes on the page itself: the bottom bar cuts off what sticks out of it) */
  const onPage = (node: HTMLElement) => {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  };
</script>

<button bind:this={button} type="button" class="nib-sleep {cls}" class:on aria-haspopup="menu" aria-expanded={open} aria-label={sleepSaid(sleep)} title={sleepSaid(sleep)} onclick={() => (open = !open)}
  ><Icon name="moon" size={16} />{#if on}<span class="left" aria-hidden="true">{sleepText(sleep)}</span>{/if}</button
>
{#if open}
  <div use:onPage><Menu title="Stop the music" {entries} anchor={button ?? null} onclose={() => (open = false)} /></div>
{/if}

<style>
  /* (round and muted until hovered, as the theme makes Spotify's own buttons in the bar: nibify.css) */
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: none;
    color: var(--nib-muted);
    cursor: pointer;
  }
  button.glass {
    min-width: 34px;
    height: 34px;
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  button:hover {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 1px;
  }
  button.on {
    padding: 0 10px 0 8px;
    color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 14%, transparent);
  }
  .left {
    font: 700 12px 'Manrope', sans-serif;
    font-variant-numeric: tabular-nums;
  }
</style>
