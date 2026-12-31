<!--
  The record and the player, as Settings → Record and the full-screen player's Look button both show them: the record's
  pressing and label (#11), the turntable's tonearm and its body. Kept on this computer (lib/settings.svelte.ts); every
  record and turntable changes as you pick.
-->
<script lang="ts" module>
  export const PRESSINGS = [
    ['glass', 'Stained glass'],
    ['clear', 'Tinted clear'],
    ['solid', 'Solid'],
    ['marble', 'Marbled'],
    ['black', 'Black'],
    ['translucent', 'Translucent'],
    ['splatter', 'Splatter'],
    ['halo', 'Halo'],
    ['swirl', 'Swirl'],
    ['glow', 'Glow'],
    ['ink', 'Ink'],
    ['galaxy', 'Galaxy'],
    ['burst', 'Sunburst'],
    ['split', 'Split'],
    ['smoke', 'Smoke'],
    ['agate', 'Agate'],
    ['picture', 'Picture disc'],
  ] as const;
</script>

<script lang="ts">
  import { CANVAS_LOOK_HINTS, CANVAS_LOOKS, FULL_CANVAS, FULL_CANVAS_HINTS, hasLook, SLEEVE_LOOK_HINTS, setArm, setArmShape, setCanvasLook, setCanvasLow, setWholeScreen, setDeck, setFullCanvas, setLabelStyle, setPress, setRecordGlow, setTiltMode, setSingles45, setSleeveOver, setVinylSound, settings, type Arm, type ArmShape, type CanvasLook, type Deck, type FullCanvas, type LabelStyle, type Press, type RecordGlow, type TiltMode, type VinylSound } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import More from './More.svelte';
  import Plinth from './Plinth.svelte';
  import RandomFrom from './RandomFrom.svelte';
  import ThisRecord from './ThisRecord.svelte';
  import Vinyl from './Vinyl.svelte';

  /** the playing record's cover, which colours the small records (none playing: the blank record's colours) */
  let { cover = null, previewed = false, brief = false }: { cover?: string | null; /** the turntable is shown above, with the record's own pressing (TurntablePreview) */ previewed?: boolean; /** just the main choices (Setup.svelte) */ brief?: boolean } = $props();

  const WITH_RANDOM = [...PRESSINGS, ['random', 'Shuffle']] as const;
  const FILLS = [
    ['window', 'The window'],
    ['screen', 'The whole screen'],
  ] as const;
  const CONTROLS = [
    ['usual', 'Usual place'],
    ['low', 'Bottom of the video'],
  ] as const;
  const LABEL_STYLES = [
    ['ring', 'Name round it'],
    ['art', 'Artwork'],
  ] as const;
  const GLOWS = [
    ['off', 'Off'],
    ['soft', 'Soft'],
    ['strong', 'Strong'],
  ] as const;
  const SOUNDS = [
    ['off', 'Off'],
    ['soft', 'Well kept'],
    ['worn', 'Well worn'],
  ] as const;
  const ARMS = [
    ['brass', 'Brass'],
    ['silver', 'Silver'],
    ['black', 'Black'],
    ['white', 'White'],
    ['copper', 'Copper'],
  ] as const;
  const SHAPES = [
    ['curved', 'Curved'],
    ['straight', 'Straight'],
  ] as const;
  const DECKS = [
    ['none', 'None'],
    ['wood', 'Walnut'],
    ['oak', 'Oak'],
    ['rosewood', 'Rosewood'],
    ['black', 'Black'],
    ['white', 'White'],
    ['steel', 'Aluminium'],
    ['acrylic', 'Smoked'],
    ['album', 'Album'],
  ] as const;
  /** the small arm's tube, as it's shaped */
  const TUBE = $derived(settings.armShape === 'straight' ? 'M47 12 L12 30' : 'M47 12 C36 14 32 27 11 30.4');
  const TILT_MODES = [
    ['mouse', 'Follows the mouse'],
    ['static', 'Lies still'],
  ] as const;
  const SINGLES = [
    ['lp', 'As an LP'],
    ['45', 'As a 45'],
  ] as const;
  const SLEEVE_POSITIONS = [
    ['front', 'Over the record'],
    ['back', 'Beside it'],
  ] as const;
</script>

{#snippet disc(v: Press)}<span class="disc" aria-hidden="true"><Vinyl image={cover} press={v} labelStyle={settings.labelStyle} glow={false} /></span>{/snippet}

{#snippet theRecord()}
  <section>
    <h4>The record</h4>
    <Chips label="Pressing" options={WITH_RANDOM} value={settings.press} onpick={(v: Press | 'random') => setPress(v)} hint={settings.press === 'random' ? 'Each album gets its own pressing, and keeps it.' : 'In the album’s colours, except Black. No two albums’ records are alike.'}>
      {#snippet before(v: Press | 'random')}
        {#if v === 'random'}
          <span class="disc dice" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7h3.2c1.6 0 3 .8 3.9 2.1l3.8 5.8c.9 1.3 2.3 2.1 3.9 2.1H21M3 17h3.2c1.6 0 3-.8 3.9-2.1l3.8-5.8C14.8 7.8 16.2 7 17.8 7H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" /></svg></span>
        {:else}{@render disc(v)}{/if}
      {/snippet}
    </Chips>
    {#if settings.press === 'random' && !brief}
      {#if cover && !previewed}<ThisRecord {cover} options={PRESSINGS} {disc} />{/if}
      <RandomFrom options={PRESSINGS} {disc} />
    {/if}
    {#if !brief}<Chips label="Glow" options={GLOWS} value={settings.recordGlow} onpick={(v: RecordGlow) => setRecordGlow(v)} />{/if}
  </section>
{/snippet}
{#snippet theSound()}
  <section>
    <h4>The sound</h4>
    <Chips label="Vinyl sound" options={SOUNDS} value={settings.vinylSound} onpick={(v: VinylSound) => setVinylSound(v)} hint={settings.vinylSound === 'off' ? 'Crackle and hiss over the music, as from a record.' : 'As loud as Spotify is. The music itself isn’t changed.'} />
  </section>
{/snippet}
{#snippet theCanvas()}
  <section>
    <h4>Canvas video</h4>
    <Chips label="Where it plays" options={FULL_CANVAS} value={settings.fullCanvas} onpick={(v: FullCanvas) => setFullCanvas(v)} hint={FULL_CANVAS_HINTS[settings.fullCanvas]} />
    {#if hasLook(settings.fullCanvas)}
      <Chips label="How it looks" options={CANVAS_LOOKS} value={settings.canvasLook} onpick={(v: CanvasLook) => setCanvasLook(v)} hint={(settings.fullCanvas === 'cover' ? SLEEVE_LOOK_HINTS : CANVAS_LOOK_HINTS)[settings.canvasLook]} />
    {/if}
    {#if settings.fullCanvas === 'room'}
      <Chips label="Controls" options={CONTROLS} value={settings.canvasLow ? 'low' as const : 'usual' as const} onpick={(v) => setCanvasLow(v === 'low')} hint={settings.canvasLow ? 'They come up at the foot of the video, and leave more of it clear.' : 'They come up where they are for a song without a video.'} />
    {/if}
  </section>
{/snippet}
{#snippet theScreen()}
  <section>
    <h4>Full screen</h4>
    <Chips label="Fills" options={FILLS} value={settings.wholeScreen ? 'screen' as const : 'window' as const} onpick={(v) => setWholeScreen(v === 'screen')} hint={settings.wholeScreen ? 'In Spotify’s own full screen, which says “press F11 to exit” as it comes. From the next time you open it.' : 'Inside Spotify’s window.'} />
  </section>
{/snippet}
{#snippet theTurntable()}
  <section>
    <h4>The turntable</h4>
    <Chips label="Sleeve" options={SLEEVE_POSITIONS} value={settings.sleeveOver ? 'front' as const : 'back' as const} onpick={(v) => setSleeveOver(v === 'front')} />
    <Chips label="Tonearm" options={ARMS} value={settings.arm} onpick={(v: Arm) => setArm(v)}>
      {#snippet before(v: Arm)}
        <svg class="arm" data-arm={v} viewBox="0 0 58 40" aria-hidden="true">
          <path d={TUBE} class="edge" /><path d={TUBE} class="tube" /><path d={TUBE} class="light" />
          <circle cx="47" cy="12" r="7" class="edge" /><circle cx="47" cy="12" r="4.4" class="cap" />
          <path d="M11 30.4 L6 33.4" class="head" />
        </svg>
      {/snippet}
    </Chips>
    <Chips label="Arm shape" options={SHAPES} value={settings.armShape} onpick={(v: ArmShape) => setArmShape(v)} />
    <Chips label="Base" options={DECKS} value={settings.deck} onpick={(v: Deck) => setDeck(v)}>
      {#snippet before(v: Deck)}
        <span class="base" aria-hidden="true">{#if v !== 'none'}<Plinth deck={v} small />{/if}<span class="platter"></span></span>
      {/snippet}
    </Chips>
  </section>
{/snippet}

<!-- (the setup starts with the turntable itself, and leaves the finer choices to Settings) -->
{#if brief}{@render theTurntable()}{:else}{@render theScreen()}{@render theCanvas()}{/if}
{@render theRecord()}
{@render theSound()}
{#if !brief}
  {@render theTurntable()}
  <section class="bare">
    <More label="More">
      <Chips label="Label" options={LABEL_STYLES} value={settings.labelStyle} onpick={(v: LabelStyle) => setLabelStyle(v)} />
      <Chips label="Singles" options={SINGLES} value={settings.singles45 ? '45' as const : 'lp' as const} onpick={(v) => setSingles45(v === '45')} hint="A record of up to three songs." />
      <Chips label="Tilt" options={TILT_MODES} value={settings.tiltMode} onpick={(v: TiltMode) => setTiltMode(v)} />
    </More>
  </section>
{/if}

<style>
  .disc {
    display: block;
    width: 58px;
    flex: none;
  }
  /* a small turntable of each kind: its body and the record on it */
  .base {
    position: relative;
    display: block;
    width: 62px;
    height: 54px;
  }
  .platter {
    /* fixed colour: a black record on an aluminium platter */
    position: absolute;
    left: 6px;
    top: 5px;
    width: 43px;
    height: 43px;
    border-radius: 50%;
    background: radial-gradient(circle closest-side, #e8e4dc 0 4%, var(--nib-brass) 5% 30%, #171513 32% 90%, #c9c5be 92%);
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.45);
  }
  .arm {
    /* fixed colour: the metals the arm comes in (as parts/Turntable has them) */
    --a0: #8c6a2a;
    --a1: #f0cf7e;
    display: block;
    width: 58px;
    height: 40px;
    fill: none;
    stroke-linecap: round;
  }
  .arm[data-arm='silver'] {
    /* fixed colour: silver */
    --a0: #7f858c;
    --a1: #f4f6f8;
  }
  .arm[data-arm='black'] {
    /* fixed colour: black */
    --a0: #1a1817;
    --a1: #6b645f;
  }
  .arm[data-arm='white'] {
    /* fixed colour: white */
    --a0: #d8d2c8;
    --a1: #fffdf8;
  }
  .arm[data-arm='copper'] {
    /* fixed colour: copper */
    --a0: #a9583a;
    --a1: #f3b08c;
  }
  .edge {
    /* fixed colour: its dark outline */
    stroke: rgba(0, 0, 0, 0.5);
    stroke-width: 5.4;
  }
  circle.edge {
    /* fixed colour: the bearing's well */
    fill: #26221f;
    stroke: var(--a0);
    stroke-width: 1.6;
  }
  .tube {
    stroke: var(--a0);
    stroke-width: 4;
  }
  .light {
    stroke: var(--a1);
    stroke-width: 1.5;
  }
  .cap {
    fill: var(--a1);
  }
  .head {
    /* fixed colour: the black head */
    stroke: #26221f;
    stroke-width: 7;
    stroke-linecap: butt;
  }
  .dice {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border: 1.5px dashed var(--nib-muted);
    border-radius: 50%;
    box-sizing: border-box;
  }
  .dice svg {
    width: 46%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
