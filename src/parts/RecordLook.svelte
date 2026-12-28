<!--
  The record and the player, as Settings → Record and the full-screen player's Look button both show them: the record's
  pressing and label (#11), the turntable's tonearm and its body. Kept on this computer (lib/settings.svelte.ts); every
  record and turntable changes as you pick.
-->
<script lang="ts">
  import { setArm, setDeck, setLabelStyle, setPress, setTiltMode, setSleeveFront, settings, type Arm, type Deck, type LabelStyle, type Press, type TiltMode } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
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
  const LABEL_STYLES = [
    ['ring', 'Name round it'],
    ['art', 'Artwork'],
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
  const SLEEVE_POSITIONS = [
    ['front', 'Over the record'],
    ['back', 'Beside it'],
  ] as const;
</script>

<section>
  <h4>The record</h4>
  <Chips label="Pressing" options={PRESSINGS} value={settings.press} onpick={(v: Press) => setPress(v)} hint="Each takes the album’s colours, except Black.">
    {#snippet before(v: Press)}
      <span class="disc" aria-hidden="true"><Vinyl image={cover} press={v} labelStyle={settings.labelStyle} /></span>
    {/snippet}
  </Chips>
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
</style>
