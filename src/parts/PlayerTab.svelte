<!--
  Settings → Player. Where the player is; then how you listen: Free or Intentional (#7), and, in Intentional, how a lock is
  asked and what it does. (The record and the turntable have their own tab, Record.)
-->
<script lang="ts">
  import { FULL_CANVAS, FULL_CANVAS_HINTS, setCanvasVideo, setFullCanvas, setPanelTurntable, setLockFullScreen, setLockPlaylists, setPlayer, setStartMode, settings, type FullCanvas, type ListenMode, type PlayerPlace } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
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
  const PLACES = [
    ['modified', 'Nibify player'],
    ['nibify', 'Sidebar player'],
    ['original', 'Original Spotify'],
  ] as const;
  const PLACE_HINTS: Record<PlayerPlace, string> = {
    nibify: 'Nibify’s own sidebar, with no bar at the bottom.',
    modified: 'The bottom bar, and the turntable in the panel on the right.',
    original: 'The bottom bar with the record in it. The panel is Spotify’s.',
  };
</script>

<section>
  <h4>The player</h4>
  <Chips label="The player is in" options={PLACES} value={settings.player} onpick={(v: PlayerPlace) => setPlayer(v)} hint={PLACE_HINTS[settings.player]} />
</section>

{#if settings.player === 'modified'}
  <section>
    <h4>The panel on the right</h4>
    <Switch label="Canvas videos" hint="A song’s video plays in place of the turntable, when it has one." on={settings.canvasVideo} onflip={setCanvasVideo} />
    <Switch label="Turntable" hint="Off: just the cover, its record turning beside it." on={settings.panelTurntable} onflip={setPanelTurntable} />
  </section>
{/if}

<section>
  <h4>Full screen</h4>
  <Chips label="Canvas videos" options={FULL_CANVAS} value={settings.fullCanvas} onpick={(v: FullCanvas) => setFullCanvas(v)} hint={FULL_CANVAS_HINTS[settings.fullCanvas]} />
</section>

<section>
  <h4>How you listen</h4>
  <Chips label="Spotify opens in" options={MODES} value={settings.startMode} onpick={(v: ListenMode) => setStartMode(v)} hint={settings.startMode === 'free' ? 'Everything just plays.' : 'An album can be locked: played from start to end.'} />
  {#if settings.startMode === 'intentional'}
    <Chips label="What can be locked" options={LOCKS} value={settings.lockPlaylists ? 'both' : 'albums'} onpick={(v: 'albums' | 'both') => setLockPlaylists(v === 'both')} hint={settings.lockPlaylists ? 'A playlist for 3 hours at most.' : 'Playlists just play.'} />
    <Chips label="Locking an album" options={ON_LOCK} value={settings.lockFullScreen ? 'full' : 'stay'} onpick={(v: 'full' | 'stay') => setLockFullScreen(v === 'full')} />
  {/if}
</section>
