<!--
  In Spotify's bottom bar, in both Spotify modes (#17): the turntable, where Spotify's Lyrics button was, opens
  nibify's full screen, which has the words; Free or Intentional (BarMode); the lock (BarLock), in Free too; and the sleep timer's moon.
-->
<script lang="ts">
  import { openFullScreen } from '../lib/fullscreen';
  import BarLock from './BarLock.svelte';
  import BarMode from './BarMode.svelte';
  import SleepButton from './SleepButton.svelte';
  import Icon from './Icon.svelte';
</script>

<span class="tools">
  <button type="button" class="nib-bar-turntable" aria-label="Full-screen turntable" title="Full screen, with the words" onclick={() => openFullScreen()}><Icon name="turntable" size={16} /></button>
  <BarMode />
  <BarLock />
  <SleepButton />
</span>

<style>
  .tools {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  /* (round and muted until hovered, as the theme makes Spotify's own buttons here: nibify.css) */
  button {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
    cursor: pointer;
  }
  button:hover {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
</style>
