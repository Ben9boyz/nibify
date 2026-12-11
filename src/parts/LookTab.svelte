<!--
  Settings → Look. One choice first: Album (everything from the playing album), Spotify (its black and green), or
  Custom, which alone shows the parts one by one: background, brightness, the blur behind, the accent. Then the
  record. Kept on this computer (lib/settings.svelte.ts); the room changes as you pick (lib/room.svelte.ts).
-->
<script lang="ts">
  import { SPOTIFY_BLACK, SPOTIFY_GREEN, setAccent, setBackground, setRoomScheme, type Accent, type Background, type RoomScheme } from '../lib/room.svelte';
  import { setCoverGlow, setLabelStyle, setLook, setPress, settings, type LabelStyle, type Look, type Press } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import Vinyl from './Vinyl.svelte';

  /** the playing record's cover, which colours the small records (none playing: the blank record's colours) */
  let { cover = null }: { cover?: string | null } = $props();

  const LOOK_CARDS: [Look, string, string][] = [
    ['album', 'Album', 'Colours and blur from the album playing'],
    ['spotify', 'Spotify', 'Spotify’s black and green, no blur'],
    ['custom', 'Custom', 'Choose each part yourself'],
  ];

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
  type Blur = 'full' | 'faint' | 'none';
  const BLURS = [
    ['full', 'Strong'],
    ['faint', 'Soft'],
    ['none', 'Off'],
  ] as const;
  const ACCENTS = [
    ['album', 'Album colour'],
    ['spotify', 'Spotify green'],
    ['custom', 'Pick…'],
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

  const blur = $derived<Blur>(settings.coverGlow ? settings.coverStrength : 'none');
  const pickBlur = (v: Blur) => (v === 'none' ? setCoverGlow(false) : setCoverGlow(true, v));

  // ← → between the three looks, as radios go
  let cards = $state<HTMLElement>();
  function onkeydown(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = LOOK_CARDS.findIndex(([l]) => l === settings.look);
    setLook(LOOK_CARDS[(i + (e.key === 'ArrowRight' ? 1 : LOOK_CARDS.length - 1)) % LOOK_CARDS.length]![0]);
    void Promise.resolve().then(() => cards?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }
</script>

<section>
  <h4>Colours</h4>
  <div class="cards" role="radiogroup" aria-label="Look" bind:this={cards} style="--nib-spotify-green: {SPOTIFY_GREEN}; --nib-spotify-dark: {SPOTIFY_BLACK}">
    {#each LOOK_CARDS as [l, name, said] (l)}
      <button type="button" role="radio" class="card {l}" aria-checked={settings.look === l} tabindex={settings.look === l ? 0 : -1} onclick={() => setLook(l)} {onkeydown}>
        <span class="swatch" aria-hidden="true"></span>
        <span class="name">{name}</span>
        <small>{said}</small>
      </button>
    {/each}
  </div>

  {#if settings.look === 'custom'}
    <div class="custom">
      <Chips label="Background" options={BACKGROUNDS} value={settings.background} onpick={(v: Background) => setBackground(v)}>
        {#snippet extra()}
          {#if settings.background === 'custom'}
            <input class="well" type="color" aria-label="Pick the background colour" value={settings.backgroundColour} oninput={(e) => setBackground('custom', e.currentTarget.value)} />
          {/if}
        {/snippet}
      </Chips>
      <Chips label="Brightness" options={SCHEMES} value={settings.scheme} onpick={(v: RoomScheme) => setRoomScheme(v)} hint={settings.scheme === 'auto' ? 'Light colours give a light room, dark ones a dark room.' : ''} />
      <Chips label="Album blur behind" options={BLURS} value={blur} onpick={pickBlur} />
      <Chips label="Accent colour" options={ACCENTS} value={settings.accent} onpick={(v: Accent) => setAccent(v)} hint="Progress bar, buttons and outlines.">
        {#snippet extra()}
          {#if settings.accent === 'custom'}
            <input class="well" type="color" aria-label="Pick the accent colour" value={settings.accentColour} oninput={(e) => setAccent('custom', e.currentTarget.value)} />
          {/if}
        {/snippet}
      </Chips>
    </div>
  {/if}
</section>

<section>
  <h4>Record</h4>
  <Chips label="Pressing" options={PRESSINGS} value={settings.press} onpick={(v: Press) => setPress(v)} hint="Each takes the album’s colours, except Black.">
    {#snippet before(v: Press)}
      <span class="disc" aria-hidden="true"><Vinyl image={cover} press={v} labelStyle={settings.labelStyle} /></span>
    {/snippet}
  </Chips>
  <Chips label="Label" options={LABEL_STYLES} value={settings.labelStyle} onpick={(v: LabelStyle) => setLabelStyle(v)} />
</section>

<style>
  .cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 10px;
    border: 1px solid var(--nib-line);
    border-radius: 12px;
    background: var(--nib-glass);
    color: var(--nib-ink);
    text-align: left;
    font: 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .card:hover {
    background: var(--nib-glass2);
  }
  .card[aria-checked='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 16%, transparent);
  }
  .name {
    font-weight: 700;
    font-size: 14px;
  }
  .card small {
    color: var(--nib-muted);
    font-size: 11.5px;
    line-height: 1.3;
  }
  /* a small picture of each look: the album's colours and blur, Spotify's own, a colour wheel */
  .swatch {
    width: 100%;
    height: 34px;
    border-radius: 8px;
    margin-bottom: 4px;
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  .album .swatch {
    background: var(--nib-cover, linear-gradient(120deg, var(--nib-amb), var(--nib-brass))) center / cover, var(--nib-brass);
  }
  .spotify .swatch {
    background: radial-gradient(circle at 78% 50%, var(--nib-spotify-green) 0 7px, transparent 8px), var(--nib-spotify-dark);
  }
  .custom .swatch,
  .card.custom .swatch {
    background: conic-gradient(from 30deg, var(--nib-brass), var(--nib-amb), var(--nib-glass2), var(--nib-brass));
  }
  .custom:not(.card) {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 14px;
    border-radius: 12px;
    background: var(--nib-glass);
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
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
