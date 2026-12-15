<!--
  Settings → Player. Behaviour: how Spotify opens, Free or Intentional (#7), and, in Intentional, how a lock is asked
  and what it does. Layout: where the player is. (The record and the turntable have their own tab, Record.)
-->
<script lang="ts">
  import { setCanvasVideo, setPanelTurntable, setLockAsk, setLockFullScreen, setLockPlaylists, setPlayer, setStartMode, settings, type ListenMode, type LockAsk, type PlayerPlace } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import Switch from './Switch.svelte';

  const MODES = [
    ['free', 'Free'],
    ['intentional', 'Intentional'],
  ] as const;
  const ASKS = [
    ['popup', 'As you press play'],
    ['after', 'After it starts'],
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
    ['nibify', 'nibify'],
    ['modified', 'Modified Spotify'],
    ['original', 'Original Spotify'],
  ] as const;
  const PLACE_HINTS: Record<PlayerPlace, string> = {
    nibify: 'Nibify’s sidebar: the record, the queue and the lock.',
    modified: 'Spotify’s bottom bar as in Original, and Spotify’s Now Playing panel in the room: the turntable at its top, the words as full screen has them, then Next in queue, About the artist and Related music videos.',
    original: 'Spotify’s bottom bar with the record turning in it, the turntable and the lock beside it, and Spotify’s right panel as Spotify has it.',
  };
</script>

<section>
  <h4>Behaviour</h4>
  <Chips label="Spotify opens in" options={MODES} value={settings.startMode} onpick={(v: ListenMode) => setStartMode(v)} hint={settings.startMode === 'free' ? 'Nothing is ever held.' : 'An album can be locked: played through, start to end.'} />
  {#if settings.startMode === 'intentional'}
    <Chips
      label="The lock is asked"
      options={ASKS}
      value={settings.lockAsk}
      onpick={(v: LockAsk) => setLockAsk(v)}
      hint={settings.lockAsk === 'popup' ? 'A pop-up as you press play on an album: in order or shuffled, and the lock. It plays once you answer.' : 'The album starts at once, and the sidebar asks whether to lock it.'}
    />
    <Chips label="What can be locked" options={LOCKS} value={settings.lockPlaylists ? 'both' : 'albums'} onpick={(v: 'albums' | 'both') => setLockPlaylists(v === 'both')} hint={settings.lockPlaylists ? 'A playlist locks like an album: for its length (3 hours at most), or for a while.' : 'Playlists play free, even in Intentional.'} />
    <Chips label="Locking an album" options={ON_LOCK} value={settings.lockFullScreen ? 'full' : 'stay'} onpick={(v: 'full' | 'stay') => setLockFullScreen(v === 'full')} />
  {/if}
</section>

<section>
  <h4>Layout</h4>
  <Chips label="The player is in" options={PLACES} value={settings.player} onpick={(v: PlayerPlace) => setPlayer(v)} hint={PLACE_HINTS[settings.player]} />
  {#if settings.player === 'modified'}
    <Switch label="Canvas videos" hint={settings.canvasVideo ? 'A song’s Canvas video plays at the top of the Now Playing panel; a song with none has the turntable.' : 'The turntable is always at the top of the Now Playing panel, never Spotify’s video.'} on={settings.canvasVideo} onflip={setCanvasVideo} />
    <Switch label="Turntable" hint={settings.panelTurntable ? 'The turntable with its arm, as in full screen.' : 'Just the album and its record turning beside it, as in the bottom bar.'} on={settings.panelTurntable} onflip={setPanelTurntable} />
  {/if}
</section>
