<!--
  A small picture of one part of a theme (lib/skin.ts styleOf), drawn from what the theme says it is, in the room's colours
  now: for choosing it in Settings → Themes → a theme of your own.
-->
<script lang="ts">
  import type { From, Part } from '../lib/design';
  import { styleOf } from '../lib/skin';

  let { part, from, side, cover = null }: { part: Part; from: From; side: 'dark' | 'light'; cover?: string | null } = $props();
</script>

<span class="pic of-{part}" class:glass={from === 'glass'} style={styleOf(part, from, side)} aria-hidden="true">
  {#if part === 'letters'}<b>Aa</b>
  {:else if part === 'panels'}<i class="pane"></i>
  {:else if part === 'buttons'}<i class="btn"></i><i class="btn on"></i><i class="btn pill"></i>
  {:else if part === 'slab'}<i class="slab"></i>
  {:else if part === 'play'}<i class="play"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg></i>
  {:else if part === 'covers'}<i class="cover" style:background-image={cover ? `url("${cover}")` : null}></i>
  {:else if part === 'line'}<i class="line"><i></i></i>
  {:else}<i class="vol"><i></i></i>{/if}
</span>

<style>
  .pic {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 100%;
    height: 58px;
    box-sizing: border-box;
    padding: 0;
    overflow: clip;
  }
  i {
    display: block;
    flex: none;
    box-sizing: border-box;
  }
  b {
    font: var(--sk-weight, 500) 30px/1.2 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: var(--sk-track, 0);
  }
  .of-panels,
  .of-slab {
    padding: 0 6px;
  }
  .of-line,
  .of-knob {
    padding: 0 10px;
  }
  .pane {
    width: 100%;
    height: 48px;
    border-radius: var(--sk-panel-r, 16px);
    corner-shape: var(--sk-panel-c, round);
    background: var(--sk-panel, color-mix(in srgb, var(--nib-panel) 74%, transparent));
    box-shadow: var(--sk-panel-edge, inset 0 0 0 1px var(--nib-line));
    outline: 1px solid color-mix(in srgb, var(--nib-ink) 9%, transparent);
  }
  .glass .pane {
    background: linear-gradient(165deg, color-mix(in srgb, var(--nib-ink) 26%, transparent), transparent 40%, color-mix(in srgb, var(--nib-ink) 10%, transparent));
    box-shadow:
      inset 1.5px 1.5px 1px -0.5px rgba(255, 255, 255, 0.7),
      inset -1px -1px 1px rgba(255, 255, 255, 0.3),
      0 6px 14px -6px rgba(0, 0, 0, 0.5);
  }
  .btn {
    width: 24px;
    height: 24px;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    background: var(--sk-btn, var(--nib-glass2));
    box-shadow: var(--sk-btn-edge, none);
  }
  .on {
    background: var(--sk-btn-on, var(--nib-brass));
  }
  .pill {
    width: 30px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
  }
  .slab {
    width: 100%;
    height: 32px;
    border-radius: var(--sk-slab-r, 999px);
    corner-shape: var(--sk-slab-c, round);
    background: var(--sk-slab, var(--nib-glass2));
    box-shadow: var(--sk-slab-edge, none);
  }
  .play {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--sk-play-r, 50%);
    corner-shape: var(--sk-play-c, round);
    background: var(--sk-play, var(--nib-knob));
    color: var(--sk-play-ink, var(--nib-on-knob));
    box-shadow: var(--sk-play-edge, 0 0 0 1px var(--nib-knob-rim));
  }
  .cover {
    width: 46px;
    height: 46px;
    border-radius: var(--sk-cover-r, 6px);
    background: color-mix(in srgb, var(--nib-ink) 26%, var(--nib-panel)) center / cover;
    box-shadow: var(--sk-frame, none);
  }
  .line,
  .vol {
    position: relative;
    width: 100%;
  }
  .line {
    height: var(--sk-h, 4px);
    border-radius: var(--sk-h-r, 99px);
    mask: var(--sk-cut, none);
    background: var(--sk-groove, color-mix(in srgb, var(--nib-ink) 16%, transparent));
  }
  .line > i {
    width: 56%;
    height: 100%;
    border-radius: inherit;
    background: var(--sk-fill, linear-gradient(var(--nib-brass), var(--nib-brass)));
  }
  .vol {
    height: calc(var(--sk-vol-h, 6) * 1px);
    border-radius: 99px;
    background:
      var(--sk-vol-fill, var(--sk-fill, linear-gradient(var(--nib-brass), var(--nib-brass)))) 0 0 / 56% 100% no-repeat,
      var(--sk-vol-groove, color-mix(in srgb, var(--nib-ink) 13%, transparent));
    box-shadow: var(--sk-vol-dent, inset 0 1px 1px color-mix(in srgb, var(--nib-shadow) 45%, transparent));
  }
  .vol > i {
    position: absolute;
    left: 56%;
    top: 50%;
    width: calc(var(--sk-knob-w, 10) * 1px);
    height: calc(var(--sk-knob-h, 20) * 1px);
    translate: -50% -50%;
    border-radius: var(--sk-knob-r, 4px);
    background: var(--sk-knob, linear-gradient(90deg, transparent calc(50% - 1px), var(--nib-brass) 0 calc(50% + 1px), transparent 0) center / 100% 60% no-repeat, var(--sk-play, var(--nib-knob)));
    box-shadow: var(--sk-knob-edge, 0 0 0 1px var(--sk-knob-rim, color-mix(in srgb, var(--nib-ink) 42%, transparent)), 0 3px 8px -2px rgba(0, 0, 0, 0.7));
    clip-path: var(--sk-knob-cut, none);
  }
</style>
