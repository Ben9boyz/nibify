<!--
  The record and the player, as Settings → Record and the full-screen player's Look button both show them: the record's
  pressing and label (#11), the turntable's tonearm and its body. Kept on this computer (lib/settings.svelte.ts); every
  record and turntable changes as you pick.
-->
<script lang="ts">
  import { setArm, setDeck, setLabelStyle, setPress, setRecordGlow, setTiltMode, setSingles45, setSleeveFront, settings, type Arm, type Deck, type LabelStyle, type Press, type RecordGlow, type TiltMode } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import RandomFrom from './RandomFrom.svelte';
  import ThisRecord from './ThisRecord.svelte';
  import Vinyl from './Vinyl.svelte';

  /** the playing record's cover, which colours the small records (none playing: the blank record's colours) */
  let { cover = null }: { cover?: string | null } = $props();

  const PRESSINGS = [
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
  ] as const;
  const WITH_RANDOM = [...PRESSINGS, ['random', 'Shuffle']] as const;
  const LABEL_STYLES = [
    ['ring', 'Name round it'],
    ['art', 'Artwork'],
  ] as const;
  const GLOWS = [
    ['off', 'Off'],
    ['soft', 'Soft'],
    ['strong', 'Strong'],
  ] as const;
  const ARMS = [
    ['brass', 'Brass'],
    ['silver', 'Silver'],
    ['black', 'Black'],
  ] as const;
  const DECKS = [
    ['none', 'None'],
    ['wood', 'Wood'],
    ['black', 'Black'],
    ['white', 'White'],
  ] as const;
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

<section>
  <h4>The record</h4>
  <Chips label="Pressing" options={WITH_RANDOM} value={settings.press} onpick={(v: Press | 'random') => setPress(v)} hint={settings.press === 'random' ? 'Each album gets its own pressing, and keeps it.' : 'In the album’s colours, except Black. No two albums’ records are alike.'}>
    {#snippet before(v: Press | 'random')}
      {#if v === 'random'}
        <span class="disc dice" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7h3.2c1.6 0 3 .8 3.9 2.1l3.8 5.8c.9 1.3 2.3 2.1 3.9 2.1H21M3 17h3.2c1.6 0 3-.8 3.9-2.1l3.8-5.8C14.8 7.8 16.2 7 17.8 7H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" /></svg></span>
      {:else}{@render disc(v)}{/if}
    {/snippet}
  </Chips>
  {#if settings.press === 'random'}
    {#if cover}<ThisRecord {cover} options={PRESSINGS} {disc} />{/if}
    <RandomFrom options={PRESSINGS} {disc} />
  {/if}
  <Chips label="Glow" options={GLOWS} value={settings.recordGlow} onpick={(v: RecordGlow) => setRecordGlow(v)} hint={settings.recordGlow === 'off' ? 'No light round the record.' : 'A thin light round the record in its own colours, breathing slowly while it plays.'} />
  <Chips label="Singles" options={SINGLES} value={settings.singles45 ? '45' as const : 'lp' as const} onpick={(v) => setSingles45(v === '45')} hint={settings.singles45 ? 'On the turntable, a record of up to three songs is a small 45 in its own small sleeve.' : 'Every record on the turntable is an LP.'} />
  <Chips label="Label" options={LABEL_STYLES} value={settings.labelStyle} onpick={(v: LabelStyle) => setLabelStyle(v)} />
  <Chips label="Sleeve" options={SLEEVE_POSITIONS} value={settings.sleeveFront ? 'front' as const : 'back' as const} onpick={(v) => setSleeveFront(v === 'front')} />
</section>

<section>
  <h4>The turntable</h4>
  <Chips label="Tonearm" options={ARMS} value={settings.arm} onpick={(v: Arm) => setArm(v)} />
  <Chips label="Turntable" options={DECKS} value={settings.deck} onpick={(v: Deck) => setDeck(v)} hint={settings.deck === 'none' ? 'The record and the arm alone, floating.' : 'A plinth under the platter.'} />
  <Chips label="Tilt" options={TILT_MODES} value={settings.tiltMode} onpick={(v: TiltMode) => setTiltMode(v)} />
</section>

<style>
  .disc {
    display: block;
    width: 52px;
    flex: none;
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
