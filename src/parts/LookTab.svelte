<!--
  Settings → Look: the room's colours (#6), the cover behind it, the accent, and the record's pressing (#11). Kept on
  this computer (lib/settings.svelte.ts); the room changes as you pick (lib/room.svelte.ts).
-->
<script lang="ts">
  import { setAccent, setBackground, setRoomScheme, type Accent, type Background, type RoomScheme } from '../lib/room.svelte';
  import { setCoverGlow, setLabelStyle, setPress, settings, type LabelStyle, type Press } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import Vinyl from './Vinyl.svelte';

  /** the playing record's cover, which colours the small records (none playing: the blank record's colours) */
  let { cover = null }: { cover?: string | null } = $props();

  const BACKGROUNDS = [
    ['album', 'Album'],
    ['spotify', 'Spotify'],
    ['nibify', 'Nibify'],
    ['custom', 'Your colour'],
  ] as const;
  const BACKGROUND_SAID: Record<Background, string> = {
    album: 'The playing album’s colours.',
    spotify: 'Spotify’s own near-black, or near-white held light.',
    nibify: 'Nibify’s own warm dark, lit by the time of day.',
    custom: 'One colour you pick, whatever plays.',
  };
  const SCHEMES = [
    ['auto', 'As the colour is'],
    ['light', 'Light'],
    ['dark', 'Dark'],
  ] as const;
  type Cover = 'full' | 'faint' | 'none';
  const COVERS = [
    ['full', 'Blurred'],
    ['faint', 'Faint glow'],
    ['none', 'None'],
  ] as const;
  const ACCENTS = [
    ['album', 'Album'],
    ['spotify', 'Spotify green'],
    ['custom', 'Your colour'],
  ] as const;
  const PRESSINGS = [
    ['glass', 'Stained glass'],
    ['clear', 'Tinted clear'],
    ['solid', 'Solid'],
    ['marble', 'Marbled'],
    ['black', 'Black'],
  ] as const;
  const LABEL_STYLES = [
    ['ring', 'Name round it'],
    ['art', 'Artwork'],
  ] as const;

  const cover_ = $derived<Cover>(settings.coverGlow ? settings.coverStrength : 'none');
  const pickCover = (v: Cover) => (v === 'none' ? setCoverGlow(false) : setCoverGlow(true, v));
</script>

<section>
  <h4>Background</h4>
  <Chips label="Colour" options={BACKGROUNDS} value={settings.background} onpick={(v: Background) => setBackground(v)} hint={BACKGROUND_SAID[settings.background]}>
    {#snippet extra()}
      {#if settings.background === 'custom'}
        <input class="well" type="color" aria-label="Background colour" value={settings.backgroundColour} oninput={(e) => setBackground('custom', e.currentTarget.value)} />
      {/if}
    {/snippet}
  </Chips>
  <Chips label="Light or dark" options={SCHEMES} value={settings.scheme} onpick={(v: RoomScheme) => setRoomScheme(v)} hint={settings.scheme === 'auto' ? 'A light colour gives a light room, a dark one a dark room.' : 'Held, the room keeps its colour; only its lightness is set.'} />
  <Chips label="Cover behind" options={COVERS} value={cover_} onpick={pickCover} hint="The playing cover, blurred, behind everything (as in full screen)." />
</section>

<section>
  <h4>Accent</h4>
  <Chips label="Accent" options={ACCENTS} value={settings.accent} onpick={(v: Accent) => setAccent(v)} hint="The progress bar, the buttons and outlines. Made light or dark enough to read on the room.">
    {#snippet extra()}
      {#if settings.accent === 'custom'}
        <input class="well" type="color" aria-label="Accent colour" value={settings.accentColour} oninput={(e) => setAccent('custom', e.currentTarget.value)} />
      {/if}
    {/snippet}
  </Chips>
</section>

<section>
  <h4>Record</h4>
  <Chips label="Pressing" options={PRESSINGS} value={settings.press} onpick={(v: Press) => setPress(v)} hint="In the sidebar, the bottom bar and full screen. Each takes the record’s colours, except Black.">
    {#snippet before(v: Press)}
      <span class="disc" aria-hidden="true"><Vinyl image={cover} press={v} labelStyle={settings.labelStyle} /></span>
    {/snippet}
  </Chips>
  <Chips label="Label" options={LABEL_STYLES} value={settings.labelStyle} onpick={(v: LabelStyle) => setLabelStyle(v)} />
</section>

<style>
  .disc {
    display: block;
    width: 24px;
    flex: none;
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
