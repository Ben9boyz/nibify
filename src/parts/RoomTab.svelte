<!--
  Settings → Themes: the themes (LookCards.svelte), the one that's on with its settings in the row under its card: light or
  dark, what moves, how blurred. A theme of your own is changed in the builder (Builder.svelte), which takes the themes' place
  until you go back to them. Kept on this computer (lib/settings.svelte.ts).
-->
<script lang="ts">
  import { aboutLook, isPainted } from '../lib/themes';
  import { changeRoom, roomSide, setRoomScheme, type RoomScheme } from '../lib/room.svelte';
  import type { Blur } from '../lib/grade';
  import { blurNow, setCoverBlur, setOpenedOwn, settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Builder from './Builder.svelte';
  import { newOwn } from '../lib/own.svelte';
  import Chips from './Chips.svelte';
  import Icon from './Icon.svelte';
  import LookCards from './LookCards.svelte';
  import LiveSwitch from './LiveSwitch.svelte';

  /** the playing record's cover */
  let { spotify, cover = null }: { spotify: SpotifyAdapter; cover?: string | null } = $props();

  /** a theme of your own is being changed: the builder is there in place of the themes */
  let building = $state(false);
  const custom = $derived(settings.look === 'custom');
  /** there's something behind that can move */
  const moves = $derived.by(() => {
    const at = custom ? settings.design.behind : 'cover';
    return isPainted(settings.look) || isPainted(at) || at === 'blend' || (at === 'cover' && settings.coverGlow);
  });
  const SCHEMES = [
    ['auto', 'Automatic'],
    ['light', 'Always light'],
    ['dark', 'Always dark'],
  ] as const;
  const CLEARER = [
    ['deep', 'Deep'],
    ['light', 'Less'],
    ['clear', 'Almost none'],
  ] as const;
  const OPENED = [
    ['own', 'Its own colours'],
    ['playing', 'The playing song’s'],
  ] as const;
  const about = $derived(aboutLook(settings.look));

</script>

{#snippet options()}
  <p>{custom ? 'Your own theme' : about[1]}.</p>
  <Chips label="Brightness" options={SCHEMES} value={settings.scheme} onpick={(v: RoomScheme) => changeRoom(() => setRoomScheme(v))} />
  <!-- (a theme goes by no album) -->
  {#if settings.look === 'album' || settings.look === 'glass'}
    <Chips label="An album or playlist you open" options={OPENED} value={settings.openedOwn ? 'own' : 'playing'} onpick={(v: 'own' | 'playing') => setOpenedOwn(v === 'own')} />
  {/if}
  {#if !custom && settings.coverGlow}
    <Chips label="Blur" options={CLEARER} value={blurNow()} onpick={(v: Blur) => changeRoom(() => setCoverBlur(v))} />
  {/if}
  {#if moves}<LiveSwitch hint="What’s behind moves while music plays, the more the faster the song." />{/if}
  <button type="button" class="build" onclick={() => (custom || changeRoom(() => newOwn()), (building = true))}><Icon name="tune" size={16} />{custom ? 'Edit this theme' : 'Make it your own'}</button>
{/snippet}

{#if building && custom}
  <Builder {spotify} {cover} side={roomSide()} onback={() => (building = false)} />
{:else}
  <section>
    <h4>Choose a theme</h4>
    <LookCards {cover} {options} onbuild={() => (building = true)} />
  </section>
{/if}

<style>
  p {
    margin: 0;
    color: var(--set-said, var(--nib-muted));
  }
  .build {
    display: inline-flex;
    align-items: center;
    justify-self: start;
    gap: 8px;
    padding: 8px 14px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 600 14.5px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .build:hover {
    background: var(--nib-glass2);
  }
  .build:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
</style>
