<!--
  Settings → Colours: the room's colours. One choice first (LookCards.svelte): Album (everything from the playing album),
  Spotify (its black and green), a ready-made theme (lib/themes.ts), or Custom, which alone shows the parts one by one:
  background, the blur behind, the accent. Light or dark is there under every look. Kept on this computer (lib/settings.svelte.ts).
-->
<script lang="ts">
  import { isPainted } from '../lib/themes';
  import { changeRoom, setAccent, setBackground, setRoomScheme, type Accent, type Background, type RoomScheme } from '../lib/room.svelte';
  import type { Blur } from '../lib/grade';
  import { blurNow, setCoverBlur, setCoverGlow, setCoverMoves, settings } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import LookCards from './LookCards.svelte';
  import Switch from './Switch.svelte';

  /** the playing record's cover */
  let { cover = null }: { cover?: string | null } = $props();

  const BACKGROUNDS = [
    ['album', 'Album colours'],
    ['spotify', 'Spotify black'],
    ['nibify', 'Warm dark'],
    ['custom', 'Pick…'],
  ] as const;
  const SCHEMES = [
    ['auto', 'Automatic'],
    ['light', 'Always light'],
    ['dark', 'Always dark'],
  ] as const;
  type Behind = 'full' | 'faint' | 'none';
  const BEHIND = [
    ['full', 'Strong'],
    ['faint', 'Soft'],
    ['none', 'Off'],
  ] as const;
  const CLEARER = [
    ['deep', 'Deep'],
    ['light', 'Less'],
    ['clear', 'Almost none'],
  ] as const;
  const BLUR_SAID: Record<Blur, string> = { deep: 'Only the cover’s colours, softly.', light: 'Its shapes show through.', clear: 'You see the cover itself.' };
  const ACCENTS = [
    ['album', 'Album colour'],
    ['spotify', 'Spotify green'],
    ['custom', 'Pick…'],
  ] as const;

  const blur = $derived<Behind>(settings.coverGlow ? settings.coverStrength : 'none');
  const pickBlur = (v: Behind) => (v === 'none' ? setCoverGlow(false) : setCoverGlow(true, v));
</script>

<section>
  <h4>The room’s colours</h4>
  <LookCards {cover} />
  <Chips label="Brightness" options={SCHEMES} value={settings.scheme} onpick={(v: RoomScheme) => changeRoom(() => setRoomScheme(v))} hint={settings.scheme !== 'auto' ? '' : settings.look === 'album' || settings.look === 'glass' ? 'Light covers give a light room, dark ones a dark room.' : 'As light or dark as its own colours.'} />

  {#if settings.look === 'custom'}
    <div class="custom">
      <Chips label="Background" options={BACKGROUNDS} value={settings.background} onpick={(v: Background) => setBackground(v)}>
        {#snippet extra()}
          {#if settings.background === 'custom'}
            <input class="well" type="color" aria-label="Pick the background colour" value={settings.backgroundColour} oninput={(e) => setBackground('custom', e.currentTarget.value)} />
          {/if}
        {/snippet}
      </Chips>
      <Chips label="Album blur behind" options={BEHIND} value={blur} onpick={pickBlur} />
      <Chips label="Accent colour" options={ACCENTS} value={settings.accent} onpick={(v: Accent) => setAccent(v)} hint="Progress bar, buttons and outlines.">
        {#snippet extra()}
          {#if settings.accent === 'custom'}
            <input class="well" type="color" aria-label="Pick the accent colour" value={settings.accentColour} oninput={(e) => setAccent('custom', e.currentTarget.value)} />
          {/if}
        {/snippet}
      </Chips>
    </div>
  {/if}
  {#if isPainted(settings.look)}
    <Switch label="Live background" hint="The picture behind moves while music plays, the more the faster the song. Off: it stands still." on={settings.coverMoves} onflip={setCoverMoves} />
  {/if}
  {#if settings.coverGlow}
    <Chips label="Blur" options={CLEARER} value={blurNow()} onpick={(v: Blur) => changeRoom(() => setCoverBlur(v))} hint={BLUR_SAID[blurNow()]} />
    <Switch label="Live background" hint="The album art behind flows round like ink in water, the more the faster the song. Off: it stands still." on={settings.coverMoves} onflip={setCoverMoves} />
  {/if}
</section>

<style>
  .custom {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  /* a round colour well, the size of a chip */
  .well {
    width: 32px;
    height: 32px;
    padding: 0;
    border: 2px solid var(--nib-brass);
    border-radius: 50%;
    background: none;
    cursor: pointer;
    overflow: hidden;
  }
  .well::-webkit-color-swatch-wrapper {
    padding: 2px;
  }
  .well::-webkit-color-swatch {
    border: 0;
    border-radius: 50%;
  }
</style>
