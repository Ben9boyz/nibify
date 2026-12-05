<script lang="ts">
  // The turntable: the album's jacket leaning at the back, a smoked see-through record on the platter with its
  // label printed round the spindle, and a brass tonearm. The arm rests off the record when nothing plays, drops
  // onto the outer groove, and works its way inward as the side plays, the way a real one does.
  import Cover from './Cover.svelte'

  let {
    image,
    album,
    artist,
    playing,
    sideProgress,
  }: { image: string | null; album: string; artist: string; playing: boolean; sideProgress: number | null } = $props()

  // the arm's swing, in degrees from hanging straight down: resting, then outer groove → inner groove
  const REST = 0
  const OUTER = 20
  const INNER = 37
  const angle = $derived(sideProgress === null && !playing ? REST : OUTER + (INNER - OUTER) * Math.max(0, Math.min(1, sideProgress ?? 0)))
  const label = $derived(`${artist} ★ ${album} ★ `.toUpperCase())
  const uid = $props.id()
  const ring = `label-ring-${uid}`
</script>

<div class="room" role="img" aria-label={playing ? `${album} by ${artist}, turning on the turntable` : `${album} by ${artist} on the turntable`}>
  <div class="deck" style:--arm="{angle}deg">
    <Cover src={image} title={album} class="jacket" />
    <div class="platter">
      <div class="disc" class:spin={playing}>
        <svg class="label" viewBox="0 0 100 100" aria-hidden="true">
          <defs><path id={ring} d="M50,50 m-35,0 a35,35 0 1,1 70,0 a35,35 0 1,1 -70,0" /></defs>
          <circle cx="50" cy="50" r="48" class="paper" />
          <text><textPath href="#{ring}" textLength="216">{label}</textPath></text>
        </svg>
      </div>
      <!-- light falls on the record from one place: the shine stays put while the record turns under it -->
      <div class="shine" aria-hidden="true"></div>
      <div class="spindle" aria-hidden="true"></div>
    </div>
    <div class="arm" aria-hidden="true">
      <span class="pivot"></span>
      <span class="rod"><span class="head"></span></span>
    </div>
  </div>
</div>

<style>
  /* measured in hundredths of the turntable's width (cqi), so it scales as one piece */
  .room {
    container-type: inline-size;
    width: 100%;
  }
  .deck {
    position: relative;
    width: 100cqi;
    height: 70cqi;
  }
  .deck :global(.jacket) {
    position: absolute;
    left: 0;
    top: 8cqi;
    width: 56cqi;
    height: 56cqi;
    border-radius: 2px;
    box-shadow: 0 30px 60px -24px #000;
    font-size: 22cqi;
  }
  .platter {
    position: absolute;
    left: 28cqi;
    top: 6cqi;
    width: 60cqi;
    height: 60cqi;
    border-radius: 50%;
    box-shadow: 0 24px 50px -16px #000d;
  }
  /* the record: smoked, see-through vinyl, grooves and all */
  .disc {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background:
      repeating-radial-gradient(circle, #ffffff0a 0 0.5px, transparent 0.5px 2.4px),
      radial-gradient(circle, transparent 0 30%, #1a120a99 31%, #140d07aa 100%);
    border: 1px solid #ffffff1c;
    backdrop-filter: blur(1.5px) saturate(1.3);
  }
  .label {
    position: absolute;
    inset: 25%;
    width: 50%;
    height: 50%;
  }
  .paper {
    fill: #17110c;
  }
  .label text {
    fill: var(--cream);
    font: 600 7.2px 'Manrope', sans-serif;
    letter-spacing: 0.06em;
  }
  .shine {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: conic-gradient(from 25deg, #fff0, #ffffff22 7%, #fff0 16%, #fff0 50%, #ffffff16 57%, #fff0 66%);
    pointer-events: none;
  }
  .spindle {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 2.4cqi;
    height: 2.4cqi;
    margin: -1.2cqi 0 0 -1.2cqi;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #fff, #b9b2a6 45%, #6d665c);
  }
  /* the tonearm hangs from its pivot at the top right and swings in over the record */
  .arm {
    position: absolute;
    left: 91cqi;
    top: 5.5cqi;
    width: 0;
    height: 0;
  }
  .pivot {
    position: absolute;
    left: -5cqi;
    top: -5cqi;
    width: 10cqi;
    height: 10cqi;
    border-radius: 50%;
    background: radial-gradient(circle at 40% 35%, #3c3631, #141110 70%);
    box-shadow:
      0 8px 18px -6px #000,
      inset 0 0 0 1px #ffffff14;
  }
  .pivot::after {
    content: '';
    position: absolute;
    inset: 3.4cqi;
    border-radius: 50%;
    background: var(--brass);
  }
  .rod {
    position: absolute;
    left: -0.6cqi;
    top: 0;
    width: 1.2cqi;
    height: 52cqi;
    border-radius: 1cqi;
    background: linear-gradient(90deg, #8a6a2e, var(--brass) 40%, #f0d08a 55%, #8a6a2e);
    transform-origin: 50% 0;
    rotate: var(--arm);
    transition: rotate 1.4s cubic-bezier(0.3, 0.7, 0.2, 1);
    box-shadow: 4px 10px 12px -6px #000a;
  }
  /* the headshell at the end of the arm, set at an angle, with the needle under it */
  .head {
    position: absolute;
    left: -1.8cqi;
    top: 48cqi;
    width: 4.8cqi;
    height: 7cqi;
    border-radius: 0.8cqi;
    background: linear-gradient(#2a2420, #0f0c0a);
    box-shadow: 0 6px 10px -4px #000;
    transform-origin: 50% 0;
    rotate: 22deg;
  }
  @media (prefers-reduced-motion: reduce) {
    .rod {
      transition: none;
    }
  }
</style>
