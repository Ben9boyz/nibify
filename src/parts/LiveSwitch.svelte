<!--
  Settings → Colours → Live background: on or off, and once it's on, how much of it: from barely moving to strong
  (lib/dance.ts danceBy). The room behind follows as it's dragged.
-->
<script lang="ts">
  import { setCoverMoves, setLiveStrength, settings } from '../lib/settings.svelte';
  import Switch from './Switch.svelte';

  let { hint }: { hint: string } = $props();
  const v = $derived(settings.liveStrength);
  const said = $derived(v < 15 ? 'Barely moving' : v < 40 ? 'Calm' : v <= 60 ? 'Normal' : v < 85 ? 'Lively' : 'Strong');
</script>

<Switch label="Live background" {hint} on={settings.coverMoves} onflip={setCoverMoves} />
{#if settings.coverMoves}
  <div class="how">
    <span class="top"><span class="lbl">Live effect</span><span class="val">{said}</span></span>
    <input type="range" min="0" max="100" step="5" aria-label="How strong the live effect is" aria-valuetext={said} value={v} style:--done="{v}%" oninput={(e) => setLiveStrength(Number(e.currentTarget.value))} />
  </div>
{/if}

<style>
  .how {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }
  .lbl {
    font-weight: 600;
  }
  .val {
    color: var(--set-said, var(--nib-muted));
    font-size: 14.5px;
  }
  /* (as the player's own lines) */
  input {
    width: 100%;
    height: 20px;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 4px;
    background: linear-gradient(90deg, var(--nib-brass) var(--done), color-mix(in srgb, var(--nib-ink) 14%, transparent) var(--done));
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 16px;
    margin-top: -6px;
    border-radius: 50%;
    background: var(--nib-ink);
    box-shadow: 0 1px 4px color-mix(in srgb, var(--nib-shadow) 60%, transparent);
  }
  input:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
    border-radius: 6px;
  }
</style>
