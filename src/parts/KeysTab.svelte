<!--
  Settings → Help: a report to send when something's wrong, which version this is, then what can be dragged where, and what the keyboard does in nibify, by place. The
  reports are devreport.ts's and lag.ts's own buttons, pressed from here once the panel is gone. The
  keys themselves are in twod/arrows.ts, twod/drop.ts, lib/undo.ts, parts/AlbumDrop.svelte and parts/FullScreen.svelte,
  the dragging in lib/queueDrop.ts and the 2D view.
-->
<script lang="ts">
  import { openSetup } from '../lib/setup.svelte';
  import More from './More.svelte';
  import VersionRow from './VersionRow.svelte';

  let { onclose }: { onclose: () => void } = $props();

  /** the panel's way out, over by then: the report is of the window without it */
  const GONE_MS = 250;
  function press(id: string, shiftKey = false): void {
    onclose();
    setTimeout(() => document.getElementById(id)?.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey })), GONE_MS);
  }
  // (Shift on the second: it compares, with each costly part of the window taken away in turn, which takes minutes)
  const REPORTS: [string, string, string, (e: MouseEvent) => void][] = [
    ['Something looks wrong', 'Copies how the window is now. Paste it to Claude.', 'Copy a report', () => press('nibify-dev-report')],
    ['Something is slow', 'Records 30 seconds as you use it, then copies what it found.', 'Record 30 s', (e) => press('nibify-lag-report', e.shiftKey)],
  ];
  const mac = /mac/i.test(navigator.platform);
  const FIND = mac ? ['⌘', 'F'] : ['Ctrl', 'F'];
  const UNDO = mac ? ['⌘', 'Z'] : ['Ctrl', 'Z'];
  const ALL = mac ? ['⌘', 'A'] : ['Ctrl', 'A'];
  const DRAGS: [string, string][] = [
    ['A song onto a playlist’s cover', 'Put in that playlist'],
    ['Several songs you picked', 'All of them, to the same places'],
    ['A song held over My playlists', 'Takes you there, to drop it'],
    ['A cover up to the top', 'Pinned'],
    ['A song, a cover or a pin onto the player', 'Added to the queue, or played next'],
  ];
  const PLACES: [string, [string[], string][]][] = [
    ['Anywhere', [[['T'], 'The full-screen turntable; again to close it'], [UNDO, 'Undo, while nibify offers it; again for the one before']]],
    [
      'Home',
      [
        [FIND, 'Search your playlists and albums'],
        [['←', '→', '↑', '↓'], 'From cover to cover'],
        [['Enter'], 'Open the cover you’re on, or the first one found'],
      ],
    ],
    [
      'The library on the left',
      [
        [['↑', '↓'], 'From playlist to playlist'],
        [['→', '←'], 'Into a folder and back out, in a list'],
      ],
    ],
    [
      'An open playlist or album',
      [
        [FIND, 'Find a song in a long playlist'],
        [['↑', '↓'], 'From song to song'],
        [['←', '→'], 'Flip to the cover before or after it'],
        [['Enter'], 'Play the song you’re on, or the first one found'],
        [[mac ? '⌘' : 'Ctrl', 'Click'], 'Pick several songs'],
        [['Shift', 'Click'], 'Pick all the songs as far as there'],
        [['Shift', '↑', '↓'], 'Pick more or fewer, from the song you’re on'],
        [['Alt', '↑', '↓'], 'Move them (or the song you’re on) up or down in a playlist of yours'],
        [['Delete'], 'Take them (or the song you’re on) out of a playlist of yours'],
        [ALL, 'Pick them all, once you’ve picked one'],
        [['Esc'], 'Let go of them; back, or close it'],
      ],
    ],
    [
      'Full screen',
      [
        [['Space'], 'Play or pause'],
        [['←', '→'], 'Five seconds back or on'],
        [['↑', '↓'], 'Louder or softer'],
        [['M'], 'Mute'],
        [['L'], 'Like the song'],
        [['T'], 'Close, as Esc does'],
        [['Esc'], 'Close'],
      ],
    ],
  ];
</script>

<section>
  <h4>If something’s wrong</h4>
  {#each REPORTS as [what, does, name, go] (what)}
    <div class="report">
      <span class="what">{what}<small>{does}</small></span>
      <button type="button" onclick={go}>{name}</button>
    </div>
  {/each}
</section>

<section>
  <h4>Updates</h4>
  <VersionRow />
</section>

<section>
  <h4>Start over</h4>
  <div class="report">
    <span class="what">The setup from the first start<small>Themes, Home, the turntable and the player, step by step.</small></span>
    <button type="button" onclick={() => (onclose(), openSetup())}>Open it</button>
  </div>
</section>

<section>
  <h4>Shortcuts</h4>
  <More label="Dragging">
    <dl>
      {#each DRAGS as [what, does] (what)}
        <div>
          <dt>{what}</dt>
          <dd class="does">{does}</dd>
        </div>
      {/each}
    </dl>
  </More>
  {#each PLACES as [place, keys] (place)}
    <More label={place}>
      <dl>
        {#each keys as [press, does] (does)}
          <div>
            <dt>{does}</dt>
            <dd>{#each press as k (k)}<kbd>{k}</kbd>{/each}</dd>
          </div>
        {/each}
      </dl>
    </More>
  {/each}
</section>

<style>
  .report {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 28px;
  }
  .what {
    display: grid;
    gap: 3px;
    font-weight: 600;
  }
  .what small {
    color: var(--set-said, var(--nib-muted));
    font-size: 0.89em;
    font-weight: 500;
    line-height: 1.45;
  }
  .report button {
    flex: none;
    padding: 10px 18px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass2);
    color: var(--nib-ink);
    font: 600 0.9em 'Manrope', sans-serif;
    cursor: pointer;
    transition: background 0.15s;
  }
  .report button:hover {
    background: color-mix(in srgb, var(--nib-ink) 20%, transparent);
  }
  .report button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  dl {
    margin: 0;
    display: grid;
    gap: 12px;
  }
  dl > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  dt {
    font: 500 16px/1.4 'Manrope', sans-serif;
    color: var(--nib-ink);
  }
  dd {
    margin: 0;
    display: flex;
    flex: none;
    gap: 5px;
  }
  .does {
    flex: 0 1 auto;
    font: 500 14.5px/1.4 'Manrope', sans-serif;
    color: var(--set-said, var(--nib-muted));
    text-align: right;
  }
  kbd {
    box-sizing: border-box;
    min-width: 28px;
    padding: 4px 8px 5px;
    border: 1px solid var(--nib-line);
    border-bottom-width: 2px;
    border-radius: 7px;
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 600 14px/1.2 'Manrope', sans-serif;
    text-align: center;
  }
</style>
