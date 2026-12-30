<!--
  Settings → Colours: the room's colours. One choice first (LookCards.svelte): Album (everything from the playing album),
  Spotify (its black and green), a ready-made theme (lib/themes.ts), or Custom, which alone shows the parts one by one:
  a theme of your own, put together (Builder.svelte). Light or dark is there under every look. Kept on this computer (lib/settings.svelte.ts).
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { isPainted } from '../lib/themes';
  import { changeRoom, roomSide, setRoomScheme, type RoomScheme } from '../lib/room.svelte';
  import type { Blur } from '../lib/grade';
  import { blurNow, setCoverBlur, settings } from '../lib/settings.svelte';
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
  const BLUR_SAID: Record<Blur, string> = { deep: 'Only the cover’s colours, softly.', light: 'Its shapes show through.', clear: 'You see the cover itself.' };

</script>

<section>
  <h4>The room’s colours</h4>
  <LookCards {cover} onbuild={() => void tick().then(() => builder?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))} />
  <Chips label="Brightness" options={SCHEMES} value={settings.scheme} onpick={(v: RoomScheme) => changeRoom(() => setRoomScheme(v))} hint={settings.scheme !== 'auto' ? '' : settings.look === 'album' || settings.look === 'glass' ? 'Light covers give a light room, dark ones a dark room.' : 'As light or dark as its own colours.'} />

  {#if isPainted(settings.look)}
    <LiveSwitch hint="The picture behind moves while music plays, the more the faster the song. Off: it stands still." />
  {/if}
  {#if settings.coverGlow && settings.look !== 'custom'}
    <Chips label="Blur" options={CLEARER} value={blurNow()} onpick={(v: Blur) => changeRoom(() => setCoverBlur(v))} hint={BLUR_SAID[blurNow()]} />
    <LiveSwitch hint="The album art behind flows round like ink in water, the more the faster the song. Off: it stands still." />
  {/if}
</section>
{#if settings.look === 'custom'}<div class="builder" bind:this={builder}><Builder {spotify} {cover} side={roomSide()} /></div>{/if}

<style>
  /* (as far from the section over it as they are from each other) */
  .builder {
    padding-top: 28px;
  }
</style>
