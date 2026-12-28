<!--
  Settings → Keys: what the keyboard does in nibify, by place. Only to read; the keys themselves are in twod/arrows.ts,
  twod/drop.ts, parts/AlbumDrop.svelte and parts/FullScreen.svelte.
-->
<script lang="ts">
  const mac = /mac/i.test(navigator.platform);
  const FIND = mac ? ['⌘', 'F'] : ['Ctrl', 'F'];
  const PLACES: [string, [string[], string][]][] = [
    [
      'The 2D view',
      [
        [FIND, 'Search your playlists and albums'],
        [['←', '→', '↑', '↓'], 'From cover to cover'],
        [['Enter'], 'Open the cover you’re on, or the first one found'],
      ],
    ],
    [
      'An open playlist or album',
      [
        [FIND, 'Find a song in a long playlist'],
        [['↑', '↓'], 'From song to song'],
        [['Enter'], 'Play the song you’re on, or the first one found'],
        [['Esc'], 'Back, or close it'],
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
        [['Esc'], 'Close'],
      ],
    ],
  ];
</script>

{#each PLACES as [place, keys] (place)}
  <section>
    <h4>{place}</h4>
    <dl>
      {#each keys as [press, does] (does)}
        <div>
          <dt>{does}</dt>
          <dd>{#each press as k (k)}<kbd>{k}</kbd>{/each}</dd>
        </div>
      {/each}
    </dl>
  </section>
{/each}

<style>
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
    font: 500 14px/1.4 'Manrope', sans-serif;
    color: var(--nib-ink);
  }
  dd {
    margin: 0;
    display: flex;
    flex: none;
    gap: 5px;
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
    font: 600 12.5px/1.2 'Manrope', sans-serif;
    text-align: center;
  }
</style>
