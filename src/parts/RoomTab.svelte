<!--
  Settings → Room: what Tune the room held (ported from nibify-old's settings drawer, #6): what the room follows, light
  or dark, the record pressing and its label (#11), the 2D covers, how an album opens, and where the player is. Kept on this computer (lib/settings.svelte.ts).
-->
<script lang="ts">
  import { roomSettings, setRoomFollows, setRoomScheme, type RoomFollows, type RoomScheme } from '../lib/room.svelte';
  import { PER_ROW, setAlbumOpens, setLabelStyle, setLabels, setPerRow, setPlayer, setCoverGlow, setLockAsk, setLockFullScreen, setPress, setStartMode, settings, type LockAsk, type AlbumOpens, type ListenMode, type LabelStyle, type Labels, type PlayerPlace, type Press } from '../lib/settings.svelte';
  import Vinyl from './Vinyl.svelte';

  /** the playing record's cover, which colours the small records (none playing: the blank record's colours) */
  let { cover = null }: { cover?: string | null } = $props();

  const MODES: [ListenMode, string][] = [
    ['free', 'Free'],
    ['intentional', 'Intentional'],
  ];
  const ASKS: [LockAsk, string][] = [
    ['popup', 'As you press play'],
    ['after', 'In the sidebar, after it starts'],
  ];
  const PRESSINGS: [Press, string][] = [
    ['glass', 'Stained glass'],
    ['clear', 'Tinted clear'],
    ['solid', 'Solid colour'],
    ['marble', 'Marbled'],
    ['black', 'Black'],
  ];
  const LABEL_STYLES: [LabelStyle, string][] = [
    ['ring', 'Name round the label'],
    ['art', 'Artwork'],
  ];

  const GROUNDS: [RoomFollows, string][] = [
    ['record', 'Follows the record'],
    ['clock', 'Follows the clock'],
  ];
  const SCHEMES: [RoomScheme, string][] = [
    ['auto', 'As the cover is'],
    ['light', 'Always light'],
    ['dark', 'Always dark'],
  ];

  const LABELS: [Labels, string][] = [
    ['under', 'Under the cover'],
    ['hover', 'On hover'],
  ];
  const OPENS: [AlbumOpens, string][] = [
    ['drop', 'Drop-down'],
    ['pull', "Spotify's page"],
    ['sleeve', "Nibify's sleeve"],
  ];
  const OPENS_SAID: Record<AlbumOpens, string> = {
    drop: 'Drop-down: its songs open under its row, iTunes style.',
    pull: "Spotify's page: the cover turns over into Spotify's own page for it, floating over the 2D view. Back, or a click beside it, turns it home.",
    sleeve: "Nibify's sleeve: the record comes out of its place, turns over to its songs and fills the view, and goes back when you close it.",
  };
  const PLACES: [PlayerPlace, string][] = [
    ['sidebar', 'Nibify sidebar'],
    ['bar', "Spotify's bottom bar"],
  ];

</script>

<div class="tab">
  <section>
    <p class="ol" id="tune-room-ground">Room</p>
    <div class="chips" role="group" aria-labelledby="tune-room-ground">
      {#each GROUNDS as [v, label] (v)}
        <button type="button" aria-pressed={roomSettings.room === v} onclick={() => setRoomFollows(v)}>{label}</button>
      {/each}
    </div>
  </section>
  <section>
    <p class="ol" id="tune-room-scheme">Light or dark</p>
    <div class="chips" role="group" aria-labelledby="tune-room-scheme">
      {#each SCHEMES as [v, label] (v)}
        <button type="button" aria-pressed={roomSettings.scheme === v} onclick={() => setRoomScheme(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">Held light or dark, the room still takes the record's colours.</p>
    <p class="sub" id="tune-cover-glow">The cover behind the room</p>
    <div class="chips" role="group" aria-labelledby="tune-cover-glow">
      <button type="button" aria-pressed={settings.coverGlow && settings.coverStrength === 'full'} onclick={() => setCoverGlow(true, 'full')}>Blurred cover</button>
      <button type="button" aria-pressed={settings.coverGlow && settings.coverStrength === 'faint'} onclick={() => setCoverGlow(true, 'faint')}>Faint glow</button>
      <button type="button" aria-pressed={!settings.coverGlow} onclick={() => setCoverGlow(false)}>None</button>
    </div>
  </section>
  <section>
    <p class="ol" id="tune-listening">Listening starts</p>
    <div class="chips" role="group" aria-labelledby="tune-listening">
      {#each MODES as [v, label] (v)}
        <button type="button" aria-pressed={settings.startMode === v} onclick={() => setStartMode(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">How Spotify opens. Intentional lets you lock an album; Free never holds anything.</p>
    <p class="sub" id="tune-lock-ask">In Intentional, the lock is asked</p>
    <div class="chips" role="group" aria-labelledby="tune-lock-ask">
      {#each ASKS as [v, label] (v)}
        <button type="button" aria-pressed={settings.lockAsk === v} onclick={() => setLockAsk(v)}>{label}</button>
      {/each}
    </div>
    <p class="sub" id="tune-lock-full">Locking an album</p>
    <div class="chips" role="group" aria-labelledby="tune-lock-full">
      <button type="button" aria-pressed={settings.lockFullScreen} onclick={() => setLockFullScreen(true)}>Opens full screen</button>
      <button type="button" aria-pressed={!settings.lockFullScreen} onclick={() => setLockFullScreen(false)}>Stays where you are</button>
    </div>
    <p class="hint">{settings.lockAsk === 'popup' ? 'A pop-up as you press play on an album: in order or shuffled, and the lock. It plays once you answer.' : 'The album starts at once, and the sidebar asks whether to lock it.'}</p>
  </section>
  <section>
    <p class="ol" id="tune-pressing">Pressing</p>
    <div class="chips" role="group" aria-labelledby="tune-pressing">
      {#each PRESSINGS as [v, label] (v)}
        <button type="button" class="pressing" aria-pressed={settings.press === v} onclick={() => setPress(v)}>
          <span class="disc" aria-hidden="true"><Vinyl image={cover} press={v} labelStyle={settings.labelStyle} /></span>{label}
        </button>
      {/each}
    </div>
    <p class="sub" id="tune-label">Label</p>
    <div class="chips" role="group" aria-labelledby="tune-label">
      {#each LABEL_STYLES as [v, label] (v)}
        <button type="button" aria-pressed={settings.labelStyle === v} onclick={() => setLabelStyle(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">For the record in the sidebar, in the bottom bar and on the full-screen turntable. Each pressing takes the playing record's colours, except Black.</p>
  </section>
  <section>
    <p class="ol" id="tune-covers">2D covers</p>
    <div class="row">
      <button class="chip" type="button" aria-pressed={settings.perRow === 0} onclick={() => setPerRow(0)}>Auto</button>
      <input
        type="range"
        aria-label="Covers per row"
        min={PER_ROW.min}
        max={PER_ROW.max}
        step="1"
        value={settings.perRow || 6}
        class:off={settings.perRow === 0}
        oninput={(e) => setPerRow(Number((e.currentTarget as HTMLInputElement).value))}
      />
      <span class="val">{settings.perRow ? `${settings.perRow} to a row` : 'As many as fit'}</span>
    </div>
    <p class="sub" id="tune-labels">Names</p>
    <div class="chips" role="group" aria-labelledby="tune-labels">
      {#each LABELS as [v, label] (v)}
        <button type="button" aria-pressed={settings.labels === v} onclick={() => setLabels(v)}>{label}</button>
      {/each}
    </div>
  </section>
  <section>
    <p class="ol" id="tune-opens">Album opens</p>
    <div class="chips" role="group" aria-labelledby="tune-opens">
      {#each OPENS as [v, label] (v)}
        <button type="button" aria-pressed={settings.albumOpens === v} onclick={() => setAlbumOpens(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">{OPENS_SAID[settings.albumOpens]}</p>
  </section>
  <section>
    <p class="ol" id="tune-player">Player</p>
    <div class="chips" role="group" aria-labelledby="tune-player">
      {#each PLACES as [v, label] (v)}
        <button type="button" aria-pressed={settings.player === v} onclick={() => setPlayer(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">The bottom bar is Spotify's own, with the record turning in it, and Spotify's right panel beside.</p>
  </section>
</div>

<style>
  .tab {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .ol {
    font: 600 15px 'Manrope', sans-serif;
    margin: 0 0 8px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chips button {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 9px 14px;
    border-radius: 999px;
    font: 600 14px 'Manrope', sans-serif;
  }
  .chips .pressing {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding-left: 6px;
  }
  .disc {
    display: block;
    width: 26px;
    flex: none;
  }
  .chips button[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .chip {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 7px 12px;
    border-radius: 999px;
    font: 600 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .chip[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  .row input {
    flex: 1;
    min-width: 0;
    accent-color: var(--nib-brass);
  }
  .row input.off {
    opacity: 0.45;
  }
  .val {
    min-width: 92px;
    color: var(--nib-muted);
    font-size: 13px;
    text-align: right;
  }
  .sub {
    margin: 12px 0 6px;
    color: var(--nib-muted);
    font: 600 13px 'Manrope', sans-serif;
  }
  .hint {
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--nib-muted);
  }
</style>
