<!--
  Settings → Colours: the room's colours. One choice first (LookCards.svelte): Album (everything from the playing album),
  Spotify (its black and green), a ready-made theme (lib/themes.ts), or Custom, which alone shows the parts one by one:
  a theme of your own, put together (Builder.svelte). Light or dark is there under every look. Kept on this computer (lib/settings.svelte.ts).
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { aboutLook, isPainted, themeOf } from '../lib/themes';
  import { changeRoom, roomSide, setRoomScheme, type RoomScheme } from '../lib/room.svelte';
  import type { Blur } from '../lib/grade';
  import { blurNow, setCoverBlur, setOpenedOwn, settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Builder from './Builder.svelte';
  import Chips from './Chips.svelte';
  import LookCards from './LookCards.svelte';
  import LiveSwitch from './LiveSwitch.svelte';

  /** the playing record's cover */
  let { spotify, cover = null }: { spotify: SpotifyAdapter; cover?: string | null } = $props();

  let builder = $state<HTMLElement>();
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
  const BLUR_SAID: Record<Blur, string> = { deep: 'Only the cover’s colours, softly.', light: 'Its shapes show through.', clear: 'You see the cover itself.' };

</script>

<section>
  <h4>The room’s colours</h4>
  <!-- (over the themes, and as tall whichever is picked: nothing moves as you try one after the other) -->
  <Chips label="Brightness" options={SCHEMES} value={settings.scheme} onpick={(v: RoomScheme) => changeRoom(() => setRoomScheme(v))} />
  <LookCards {cover} onbuild={() => void tick().then(() => builder?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))} />
</section>
{#if settings.look !== 'custom'}
<section>
  <h4>{about[0]}</h4>
  <p>{about[1]}.</p>
  <!-- (a theme goes by no album) -->
  {#if settings.look !== 'spotify' && !themeOf(settings.look)}
    <Chips label="An album or playlist you open" options={OPENED} value={settings.openedOwn ? 'own' : 'playing'} onpick={(v: 'own' | 'playing') => setOpenedOwn(v === 'own')} hint={settings.openedOwn ? 'It’s in the colours of its own cover.' : 'It stays in the playing song’s colours, on Spotify’s own pages too, and changes when the track does.'} />
  {/if}

  {#if isPainted(settings.look)}
    <LiveSwitch hint="The picture behind moves while music plays, the more the faster the song. Off: it stands still." />
  {/if}
  {#if settings.coverGlow}
    <Chips label="Blur" options={CLEARER} value={blurNow()} onpick={(v: Blur) => changeRoom(() => setCoverBlur(v))} hint={BLUR_SAID[blurNow()]} />
    <LiveSwitch hint="The album art behind flows round like ink in water, the more the faster the song. Off: it stands still." />
  {/if}
</section>
{:else}<div class="builder" bind:this={builder}><Builder {spotify} {cover} side={roomSide()} /></div>{/if}

<style>
  p {
    margin: 0;
    color: var(--set-said, var(--nib-muted));
  }
  /* (as far from the section over it as they are from each other) */
  .builder {
    padding-top: 28px;
  }
</style>
