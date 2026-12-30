<!--
  Settings → Player. What the panel on the right shows; then how you listen: Free or Intentional (#7), and, in Intentional, how a lock is
  asked and what it does. (The record and the turntable have their own tab, Record.)
-->
<script lang="ts">
  import { setBarRecord, setCanvasVideo, setPanelTurntable, setLockFullScreen, setLockPlaylists, setStartMode, settings, type ListenMode } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import More from './More.svelte';
  import Switch from './Switch.svelte';

  const MODES = [
    ['free', 'Free'],
    ['intentional', 'Intentional'],
  ] as const;
  const ON_LOCK = [
    ['full', 'Opens full screen'],
    ['stay', 'Stays where you are'],
  ] as const;
  const LOCKS = [
    ['albums', 'Albums only'],
    ['both', 'Albums and playlists'],
  ] as const;
</script>

<section>
  <h4>The panel on the right</h4>
  <Switch label="Canvas videos" hint="A song’s video plays in place of the turntable, when it has one." on={settings.canvasVideo} onflip={setCanvasVideo} />
  <Switch label="Turntable" hint="Off: just the cover, its record turning beside it." on={settings.panelTurntable} onflip={setPanelTurntable} />
</section>

<section>
  <h4>How you listen</h4>
  <Chips label="Spotify opens in" options={MODES} value={settings.startMode} onpick={(v: ListenMode) => setStartMode(v)} hint={settings.startMode === 'free' ? 'Everything just plays.' : 'An album can be locked: played from start to end.'} />
  {#if settings.startMode === 'intentional'}
    <Chips label="What can be locked" options={LOCKS} value={settings.lockPlaylists ? 'both' : 'albums'} onpick={(v: 'albums' | 'both') => setLockPlaylists(v === 'both')} hint={settings.lockPlaylists ? 'A playlist for 3 hours at most.' : 'Playlists just play.'} />
    <Chips label="Locking an album" options={ON_LOCK} value={settings.lockFullScreen ? 'full' : 'stay'} onpick={(v: 'full' | 'stay') => setLockFullScreen(v === 'full')} />
  {/if}
</section>

<section class="bare">
  <More label="More">
    <Switch label="Record in the bottom bar" hint="Peeks out from behind the cover, while none turns on the right. Off: Spotify’s plain cover." on={settings.barRecord} onflip={setBarRecord} />
  </More>
</section>
