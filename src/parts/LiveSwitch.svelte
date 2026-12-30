<!--
  Settings → Colours → Live background: on or off, and once it's on, how much of it: from barely moving to strong
  (lib/dance.ts danceBy). The room behind follows as it's dragged.
-->
<script lang="ts">
  import { setCoverMoves, setLiveStrength, settings } from '../lib/settings.svelte';
  import Dial from './Dial.svelte';
  import Switch from './Switch.svelte';

  let { hint }: { hint: string } = $props();
  const v = $derived(settings.liveStrength);
  const said = $derived(v < 15 ? 'Barely moving' : v < 40 ? 'Calm' : v <= 60 ? 'Normal' : v < 85 ? 'Lively' : 'Strong');
</script>

<Switch label="Live background" {hint} on={settings.coverMoves} onflip={setCoverMoves} />
{#if settings.coverMoves}
  <Dial label="Live effect" value={v} min={0} max={100} step={5} {said} onset={setLiveStrength} />
{/if}
