<!--
  The song's Canvas in full screen (lib/canvasMirror), as Settings → Turntable → Canvas videos says: behind the record and
  the buttons, melting into the room on every side; or on the cover itself. It
  fades in once it's there and out as the song goes; a song without one leaves everything as it was.
-->
<script lang="ts">
  import { mirrorCanvas, type Mirror } from '../lib/canvasMirror';
  import type { Track } from '../spotify/adapter';

  let { track, paused, on, shows = $bindable(false) }: { track: Track | null; paused: boolean; on: 'room' | 'cover'; shows?: boolean } = $props();

  let node = $state<HTMLCanvasElement>();
  let mirror = $state.raw<Mirror | null>(null);
  $effect(() => {
    if (!node) return;
    const m = (mirror = mirrorCanvas(node, (s) => (shows = s)));
    return () => {
      m.stop();
      mirror = null;
      shows = false;
    };
  });
  $effect(() => mirror?.song(track, paused));
</script>

<div class="canvas {on}" class:shows aria-hidden="true"><canvas bind:this={node} width="9" height="16"></canvas></div>

<style>
  .canvas {
    position: absolute;
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    /* (out a little quicker than in: the next song's own comes over it) */
    transition: opacity 0.7s ease;
  }
  .canvas.shows {
    opacity: 1;
    transition: opacity 1.2s ease;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* It has no edge anywhere: eased away to nothing on every side, it melts into the room (and is gone at the foot, where
     the song and its buttons are). */
  .room {
    inset: 0 auto 0 0;
    width: 78%;
    --across: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 8%, transparent) 4%, color-mix(in srgb, var(--nib-ink) 30%, transparent) 9%, color-mix(in srgb, var(--nib-ink) 65%, transparent) 16%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 23%, var(--nib-ink) 28%, var(--nib-ink) 60%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 67%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 76%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 86%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 94%, transparent 100%);
    --down: linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 14%, transparent) 4%, color-mix(in srgb, var(--nib-ink) 50%, transparent) 12%, color-mix(in srgb, var(--nib-ink) 86%, transparent) 21%, var(--nib-ink) 28%, var(--nib-ink) 46%, color-mix(in srgb, var(--nib-ink) 90%, transparent) 54%, color-mix(in srgb, var(--nib-ink) 64%, transparent) 65%, color-mix(in srgb, var(--nib-ink) 34%, transparent) 77%, color-mix(in srgb, var(--nib-ink) 12%, transparent) 88%, transparent 100%);
    -webkit-mask-image: var(--across), var(--down);
    mask-image: var(--across), var(--down);
    -webkit-mask-composite: source-in;
    mask-composite: intersect;
  }
  .room canvas {
    /* (tall pictures, cut to a wide window: what they're of is mostly a little above the middle) */
    object-position: 50% 38%;
  }
  /* Behind the words the picture is as clear as round the record, its colours kept, only its light turned down enough for
     them to be read on a white one (in a light room its dark turned up). */
  .room::after {
    content: '';
    position: absolute;
    inset: 0;
    /* fixed colour: how much of the picture's own light is let through; no colour of the room's */
    background: linear-gradient(90deg, #fff 26%, #d4d4d4 36%, #969696 48%, #828282 58%);
    mix-blend-mode: multiply;
  }
  :global(:root[data-ground='light']) .room::after {
    /* fixed colour: as above */
    background: linear-gradient(90deg, #000 26%, #2b2b2b 36%, #696969 48%, #7d7d7d 58%);
    mix-blend-mode: screen;
  }
  /* fixed colour: the light along the cover's spine and edge, as on the picture under it */
  .cover {
    inset: 0;
    z-index: 1;
    border-radius: 3px;
  }
  .cover::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    /* fixed colour: the sleeve's own light and fold */
    background: linear-gradient(90deg, rgba(255, 255, 255, 0.16), rgba(0, 0, 0, 0.2) 1.6%, transparent 3%), linear-gradient(125deg, rgba(255, 255, 255, 0.1), transparent 42%);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.07);
  }
  @media (prefers-reduced-motion: reduce) {
    .canvas {
      display: none;
    }
  }
</style>
