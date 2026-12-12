<!--
  The record and the player, as Settings → Look and the full-screen player's Look button both show them: the record's
  pressing and label (#11), the turntable's tonearm and its body. Kept on this computer (lib/settings.svelte.ts); every
  record and turntable changes as you pick.
-->
<script lang="ts">
  import { setArm, setDeck, setLabelStyle, setPress, settings, type Arm, type Deck, type LabelStyle, type Press } from '../lib/settings.svelte';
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
</script>

<Chips label="Pressing" options={PRESSINGS} value={settings.press} onpick={(v: Press) => setPress(v)} hint="Each takes the album’s colours, except Black.">
  {#snippet before(v: Press)}
    <span class="disc" aria-hidden="true"><Vinyl image={cover} press={v} labelStyle={settings.labelStyle} /></span>
  {/snippet}
</Chips>
<Chips label="Label" options={LABEL_STYLES} value={settings.labelStyle} onpick={(v: LabelStyle) => setLabelStyle(v)} />
<Chips label="Tonearm" options={ARMS} value={settings.arm} onpick={(v: Arm) => setArm(v)} />
<Chips label="Turntable" options={DECKS} value={settings.deck} onpick={(v: Deck) => setDeck(v)} hint={settings.deck === 'none' ? 'The record and the arm alone, floating.' : 'A plinth under the platter.'} />

<style>
  .disc {
    display: block;
    width: 24px;
    flex: none;
  }
</style>
