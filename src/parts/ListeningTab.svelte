<!--
  Settings → Listening: how Spotify opens, Free or Intentional (#7), and, in Intentional, how a lock is asked and what
  it does; where the player is; and the library on the left (#15).
-->
<script lang="ts">
  import { setLockAsk, setLockFullScreen, setLockPlaylists, setPlayer, setStartMode, settings, type ListenMode, type LockAsk, type PlayerPlace, setLibrary, setLikedSongs, setFolders, setAutoCollapse } from '../lib/settings.svelte';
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
    modified: 'Spotify’s bottom bar, with the record turning in it. For now the same as Original; Spotify’s Now Playing panel in the room’s colours comes next.',
    original: 'Spotify’s bottom bar, with the record turning in it, and Spotify’s right panel as Spotify has it.',
  };
</script>

<section>
  <h4>Listening</h4>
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
  <h4>Player</h4>
  <Chips label="The player is in" options={PLACES} value={settings.player} onpick={(v: PlayerPlace) => setPlayer(v)} hint={PLACE_HINTS[settings.player]} />
</section>

<section>
  <h4>Library</h4>
  <Switch label="Library on the left" hint="Spotify’s library beside the 2D and 3D views: your playlists one click away." on={settings.library} onflip={setLibrary} />
  {#if settings.library}
    <Switch label="Liked Songs" hint="Its row at the top of the library." on={settings.likedSongs} onflip={setLikedSongs} />
    <Switch label="Folders" hint={settings.folders ? 'Folders open and close, as in Spotify.' : 'Every playlist in one list, by its own name.'} on={settings.folders} onflip={setFolders} />
    <Switch label="Collapse for Albums and Artists" hint={settings.autoCollapse ? 'Opening Albums or Artists folds the library away. Spotify’s Open Your Library brings it back.' : 'The library stays open when you open Albums or Artists.'} on={settings.autoCollapse} onflip={setAutoCollapse} />
  {/if}
</section>
