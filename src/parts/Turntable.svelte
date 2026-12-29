<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Turntable.svelte) for the full-screen player (#10).
  // The turntable, ported from the draft's vinyl(): the record (parts/Vinyl, the one drawn everywhere) on the platter,
  // lifted off it in 3D, and a brass tonearm above it all. The arm rests off the record when nothing plays, drops onto
  // the outer groove and crosses to the centre as the record (one disc of the album) plays. When the next disc starts
  // (a new `record`), it goes as by hand: the arm lifts and swings away, the old record goes back into its sleeve, the
  // new one comes out of it onto the platter, and the arm swings over and is lowered. The arm lifts to go anywhere (another
  // song on the record too). With reduced motion everything is simply where it goes.
  // The pressing, the label, the arm and the body (`deck`: none, or a plinth, parts/Plinth) are chosen in
  // Settings → Record and in full screen (parts/RecordLook).
  import type { ComponentProps } from 'svelte'
  import type { TransitionConfig } from 'svelte/transition'
  import Plinth from './Plinth.svelte'
  import Vinyl from './Vinyl.svelte'
  import { untrack } from 'svelte'
  import { coast } from '../lib/coast'
  import { armAngle, bandsOf, SINGLE_SCALE, type DiscSize } from '../lib/discs'
  import type { Palette } from '../lib/palette'
  import type { Arm, ArmShape, Deck } from '../lib/settings.svelte'

  let {
    image = null,
    title = '',
    label,
    palette,
    playing = false,
    needle = null,
    record = '',
    blank = false,
    empty = false,
    size = 'lp',
    gaps = '',
    home = 'hand',
    press,
    labelStyle,
    arm = 'brass',
    armShape = 'curved',
    deck = 'none',
    description,
  }: {
    image?: string | null
    title?: string
    /** printed round the label, e.g. "Joni Mitchell ★ Blue ★" */
    label: string
    /** the pressing's colours; read from the cover when not given */
    palette?: Palette
    playing?: boolean
    /** how far the needle has crossed the record, 0 (the edge) to 1 (the centre), or null when not known */
    needle?: number | null
    /** which record is on (one per album and disc): a new one drops in */
    record?: string
    /** no record on: a black one, no cover */
    blank?: boolean
    /** the record is off the platter (back in its sleeve): an empty platter, the arm at rest */
    empty?: boolean
    /** a single is a 45 on the platter */
    size?: DiscSize
    /** where its songs change, in shares of it played, by commas ('' not known) */
    gaps?: string
    /** where a record goes and comes from: the sleeve lying over the turntable's left, or lifted off and put on by hand */
    home?: 'sleeve' | 'hand'
    /** the pressing and the label (the record's own defaults when not given) */
    press?: ComponentProps<typeof Vinyl>['press']
    labelStyle?: ComponentProps<typeof Vinyl>['labelStyle']
    arm?: Arm
    armShape?: ArmShape
    /** the body under the platter: none (the record and arm alone), or a plinth */
    deck?: Deck
    description: string
  } = $props()

  // the arm's swing: resting at 0°, down on the record's outer groove, working in to its inner one (lib/discs)
  // (in steps of a tenth of a degree, one every ten seconds or so: moved a hair on every tick, it never stopped moving,
  // and the whole turntable was drawn again on every frame)
  const due = $derived(blank || empty ? 0 : Math.round(armAngle(needle, playing, size) * 10) / 10)
  const id = $props.id()
  const bands = $derived(gaps ? bandsOf(gaps.split(',').map(Number), size) : undefined)

  // ── the arm goes as a hand (or the lever) takes it: up, over, down ──
  const LIFT_MS = 160
  const SWING_MS = 620
  /** it's out of the way this long as the record is changed (from its lifting) */
  const AWAY_MS = 1000
  /** …and onto an empty platter, from the new one's coming */
  const ONTO_MS = 560
  /** less than this it's the record playing on (in degrees) */
  const PLAYED = 0.35
  const still = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  // svelte-ignore state_referenced_locally (where it is as the turntable comes)
  let angle = $state(due)
  let up = $state(false)
  let away = $state(false)
  // svelte-ignore state_referenced_locally
  let on = record
  /** the platter is empty as this one comes (the one before was taken off as somebody set out with this) */
  // svelte-ignore state_referenced_locally
  let bare = empty
  $effect(() => {
    if (empty) bare = true
  })
  $effect(() => {
    if (record === on) return
    on = record
    if (still()) return
    away = true
    const back = setTimeout(() => (away = false), bare ? ONTO_MS : AWAY_MS)
    bare = false
    return () => clearTimeout(back)
  })
  $effect(() => {
    const to = away ? 0 : due
    const [from, lifted] = untrack(() => [angle, up])
    if (still()) return void ((angle = to), (up = false))
    const far = Math.abs(to - from) > PLAYED
    if (!far) angle = to
    if (!far && !lifted) return
    up = true
    const wait = !far || lifted ? 0 : LIFT_MS
    const swing = setTimeout(() => (angle = to), wait)
    const lower = away ? undefined : setTimeout(() => (up = false), wait + SWING_MS)
    return () => {
      clearTimeout(swing)
      clearTimeout(lower)
    }
  })
  /** the arm's tube from its bearing to its head: a slow S, or straight with the head set at its angle */
  const TUBE = $derived(armShape === 'straight' ? 'M215 25 L212.2 172.6 L210.6 176.6' : 'M215 25 C215.6 70 219.4 96 218.6 128 C218 152 216.4 167.6 210.6 176.6')
  /** where the resting arm lies in its clip */
  const REST = $derived(armShape === 'straight' ? 212.8 : 217.8)

  // a record changed for the next one: once the arm is out of the way the old one goes, and the new one comes after it
  // (all of it at the record's own height: seen through, a group is laid flat, and it jumped as it settled)
  const calm = (node: Element): boolean => !!node.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches
  const HEIGHT = 'translateZ(16px)'
  const out3 = (t: number) => 1 - (1 - t) ** 3
  const both = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
  /** how far to the left the sleeve is, in the platter's widths */
  // (by the record itself: the one going may be of another size than the one coming)
  const between = (node: Element) => {
    const sleeve = node.querySelector('.puck') ? -58 : -51
    return (t: number, u: number) => (home === 'sleeve' ? `transform: ${HEIGHT} translateX(${u * sleeve}%)` : `opacity: ${Math.min(1, t * 1.8)}; transform: ${HEIGHT} translate(${u * 5}%, ${u * -16}%) scale(${1 + u * 0.13})`)
  }
  const put = (node: Element): TransitionConfig => (calm(node) ? { duration: 0 } : { delay: bare ? 120 : 660, duration: 560, easing: out3, css: between(node) })
  const take = (node: Element): TransitionConfig => {
    if (calm(node)) return { duration: 0 }
    // (nobody puts a turning record away)
    coast(node.querySelector('.turn'), 0, 420)
    return { delay: empty ? 130 : 240, duration: empty ? 340 : 440, easing: both, css: between(node) }
  }
</script>

<div class="vy" data-arm={arm} role="img" aria-label={description}>
  {#if deck !== 'none'}
    <div class="stand" aria-hidden="true"><Plinth {deck}>
      <span class="mat"></span>
      <!-- the pitch slider, the lamp and the start button, in the corners the record and the arm leave free -->
      <svg class="knobs" viewBox="-7.2 -4.4 254.4 228.8" class:lit={playing && !blank}>
        <!-- the 45's adapter in its hollow until a 45 is on (where the sleeve never covers it) -->
        <circle cx="180" cy="12" r="8.3" fill="rgba(0,0,0,.42)" />
        <circle cx="180" cy="12.5" r="8.3" fill="none" stroke="rgba(255,255,255,.16)" stroke-width=".6" />
        {#if size !== '45' || empty}
          <circle cx="180" cy="12" r="7.2" class="cap" />
          <circle cx="180" cy="12" r="5.1" fill="none" stroke="rgba(0,0,0,.22)" stroke-width=".9" />
          <circle cx="180" cy="12" r="1.5" fill="rgba(0,0,0,.6)" />
        {/if}
        <!-- the clip the arm rests in, and the lever that lowers it -->
        <g transform="translate({REST} 146)">
          <rect x="-6.4" y="-2.6" width="12.8" height="6.4" rx="3.2" fill="rgba(0,0,0,.3)" />
          <rect x="-6.4" y="-3.6" width="12.8" height="6.4" rx="3.2" class="post" />
          <path d="M-3.9 -3.2v5.6M3.9 -3.2v5.6" stroke="rgba(255,255,255,.22)" stroke-width=".7" />
        </g>
        <circle cx="236" cy="66" r="3.6" fill="rgba(0,0,0,.4)" />
        <circle cx="236" cy="65.4" r="3" class="post" />
        <path d="M236 65.4 L241.4 {playing && !blank ? 74.5 : 57}" class="lever" />
        <rect x="233.4" y="104" width="3.2" height="62" rx="1.6" fill="rgba(0,0,0,.55)" />
        <path d="M229.5 135h1.8M238.7 135h1.8M230 112h1.2M230 158h1.2M238.8 112h1.2M238.8 158h1.2" class="mark" />
        <rect x="230.2" y="131.4" width="9.6" height="7.2" rx="1.6" class="cap" />
        <path d="M231 135h8" stroke="rgba(0,0,0,.45)" stroke-width=".8" />
        <!-- the start button, the two speeds beside it (the one it runs at lit), and the strobe that lights the platter's dots -->
        <circle cx="232" cy="208.5" r="8.4" fill="rgba(0,0,0,.4)" />
        <circle cx="232" cy="207.8" r="7.4" class="cap" />
        <circle cx="232" cy="207.8" r="5.2" fill="none" stroke="rgba(0,0,0,.16)" stroke-width=".7" />
        <path d="M230.6 205.2l3.9 2.6-3.9 2.6z" fill="rgba(0,0,0,.45)" />
        {#each [['33', 203.2], ['45', 211.6]] as [speed, y] (speed)}
          <rect x="209.6" y={Number(y) - 2.6} width="10.4" height="5.8" rx="1.3" fill="rgba(0,0,0,.4)" />
          <rect x="209.6" y={Number(y) - 3} width="10.4" height="5.6" rx="1.3" class="cap" />
          <text x="214.8" y={Number(y) + 1.4} class="speed">{speed}</text>
          <circle cx="223.2" cy={y} r=".95" class="led" class:run={(speed === '45') === (size === '45')} />
        {/each}
        <defs><radialGradient id="{id}g"><stop offset="0" stop-color="#ff4a2c" /><stop offset=".45" stop-color="#ff4a2c" stop-opacity=".5" /><stop offset="1" stop-color="#ff4a2c" stop-opacity="0" /></radialGradient></defs>
        <ellipse cx="189.4" cy="183.4" rx="14" ry="8.5" transform="rotate(-42 190.5 184.5)" fill="url(#{id}g)" class="glint" />
        <circle cx="199.4" cy="193.4" r="4.7" fill="rgba(0,0,0,.4)" />
        <circle cx="199" cy="192.6" r="4.4" class="post" />
        <path d="M195.6 190.6a4.2 4.2 0 0 1 2.2 -2.1" class="lamp" />
        <!-- a screw in each corner -->
        {#each [[-1.6, 1.4], [-1.6, 218.6], [241.6, 218.6]] as [x, y], i (i)}
          <circle cx={x} cy={y} r="1.9" class="cap" />
          <path d="M-1.1 0h2.2M0 -1.1v2.2" transform="translate({x} {y}) rotate({i * 31 + 12})" stroke="rgba(0,0,0,.6)" stroke-width=".5" />
        {/each}
      </svg>
    </Plinth></div>
  {/if}
  <!-- (a list of one or none: a record comes and goes the same whether another follows it or not) -->
  {#each empty ? [] : [record] as r (r)}
    <div class="plat" style:--scale={size === '45' ? SINGLE_SCALE : 1} in:put out:take>
      <Vinyl {image} {title} {label} {palette} spinning={playing && !blank && !away} heavy {bands} {blank} {size} {press} {labelStyle} />
      {#if size === '45'}<span class="puck"></span>{/if}
    </div>
  {/each}
  <svg class="tarm" viewBox="0 0 240 220" aria-hidden="true">
    <defs>
      <linearGradient id="{id}b" x1="0" x2="1">
        <stop offset="0" style="stop-color:var(--a0)" />
        <stop offset=".5" style="stop-color:var(--a1)" />
        <stop offset="1" style="stop-color:var(--a2)" />
      </linearGradient>
      <radialGradient id="{id}r" cx=".4" cy=".35" r=".7">
        <stop offset="0" stop-color="#4c443e" />
        <stop offset="1" stop-color="#151210" />
      </radialGradient>
      <linearGradient id="{id}m" x1=".15" y1="0" x2=".85" y2="1">
        <stop offset="0" stop-color="#d9d6d0" />
        <stop offset=".45" stop-color="#77736d" />
        <stop offset=".6" stop-color="#4c4945" />
        <stop offset="1" stop-color="#a19d96" />
      </linearGradient>
      <linearGradient id="{id}w" x1="0" x2="1">
        <stop offset="0" stop-color="#0f0d0c" />
        <stop offset=".3" stop-color="#6b645e" />
        <stop offset=".55" stop-color="#2b2724" />
        <stop offset="1" stop-color="#0d0b0a" />
      </linearGradient>
      <radialGradient id="{id}c" cx=".34" cy=".28" r=".85">
        <stop offset="0" style="stop-color:var(--a1)" />
        <stop offset=".55" style="stop-color:var(--a2)" />
        <stop offset="1" style="stop-color:var(--a0)" />
      </radialGradient>
      <linearGradient id="{id}y" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5b5550" />
        <stop offset=".4" stop-color="#34302d" />
        <stop offset="1" stop-color="#171412" />
      </linearGradient>
      <!-- (light on the knurled ring, from above left, as on all the metal) -->
      <linearGradient id="{id}k" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="rgba(255,255,255,.5)" />
        <stop offset=".5" stop-color="rgba(0,0,0,.15)" />
        <stop offset="1" stop-color="rgba(0,0,0,.6)" />
      </linearGradient>
      <linearGradient id="{id}h" x1="0" x2="1">
        <stop offset="0" stop-color="#4d4742" />
        <stop offset=".5" stop-color="#26221f" />
        <stop offset="1" stop-color="#141110" />
      </linearGradient>
    </defs>
    <!-- what it stands on: a turned ring with a knurled one in it (the arm's height), and the dark well of its bearing -->
    <circle cx="218" cy="32" r="22.4" fill="rgba(0,0,0,.14)" />
    <circle cx="216.6" cy="29" r="21.4" fill="rgba(0,0,0,.26)" />
    <circle cx="215" cy="25" r="20" fill="url(#{id}m)" />
    <circle cx="215" cy="25" r="19.5" fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".4" />
    <circle cx="215" cy="25" r="17.7" fill="#1b1816" />
    <circle cx="215" cy="25" r="16.5" fill="none" stroke="#6d6862" stroke-width="2.2" stroke-dasharray=".62 .5" />
    <circle cx="215" cy="25" r="16.5" fill="none" stroke="url(#{id}k)" stroke-width="2.4" />
    <circle cx="215" cy="25" r="15.2" fill="url(#{id}r)" stroke="rgba(0,0,0,.6)" stroke-width=".7" />
    <circle cx="215" cy="25" r="11.6" fill="none" stroke="rgba(255,255,255,.08)" stroke-width=".7" />
    <!-- (its height, engraved) -->
    <path d="M215 7.4v1.6M206.2 9.8l.8 1.4M223.8 9.8l-.8 1.4" stroke="rgba(255,255,255,.5)" stroke-width=".5" />
    <g class="arm" class:up style:transform="rotate({angle}deg)" data-angle={angle}>
      <!-- its shadow on the record, soft at the edge -->
      <g class="shade" fill="none" stroke="rgba(0,0,0,.17)" stroke-linecap="round">
        <path d={TUBE} stroke-width="8" />
        <path d={TUBE} stroke-width="4.6" />
        <path d="M209.4 178.4 L202.8 188.3" stroke-width="10" />
      </g>
      <g class="lifts">
        <!-- the counterweight on its threaded stub: ribbed for the fingers, its dial of grams in front -->
        <rect x="213.2" y="-2" width="3.6" height="24" fill="url(#{id}b)" />
        <path d="M213.2 13.6h3.6M213.2 15h3.6M213.2 16.4h3.6M213.2 17.8h3.6" stroke="rgba(0,0,0,.35)" stroke-width=".5" />
        <rect x="205.4" y="-4.6" width="19.2" height="13" rx="2.4" fill="url(#{id}w)" stroke="rgba(0,0,0,.5)" stroke-width=".4" />
        <path d="M207.4 -4v11.8M209 -4.3v12.4M210.8 -4.4v12.6M212.8 -4.4v12.6M215 -4.4v12.6M217.2 -4.4v12.6M219.2 -4.4v12.6M221 -4.3v12.4M222.6 -4v11.8" stroke="rgba(0,0,0,.42)" stroke-width=".7" />
        <path d="M206.4 -3.2h17.2" stroke="rgba(255,255,255,.16)" stroke-width=".6" />
        <rect x="206.6" y="8.4" width="16.8" height="3.6" rx=".9" fill="url(#{id}b)" stroke="rgba(0,0,0,.4)" stroke-width=".4" />
        <path d="M208.4 10v1.7M210 10.6v1.1M211.6 10.6v1.1M213.2 10.6v1.1M215 10v1.7M216.8 10.6v1.1M218.4 10.6v1.1M220 10.6v1.1M221.6 10v1.7" stroke="rgba(0,0,0,.65)" stroke-width=".4" />
        <!-- the tube: its dark edge, the metal, the shade along one side and the light along the other -->
        <path d={TUBE} stroke="rgba(0,0,0,.6)" stroke-width="5.1" fill="none" stroke-linecap="round" />
        <path d={TUBE} stroke="var(--a2)" stroke-width="4.3" fill="none" stroke-linecap="round" />
        <path d={TUBE} stroke="var(--a0)" stroke-width="1.5" fill="none" stroke-linecap="round" transform="translate(1.3 .1)" />
        <path d={TUBE} stroke="var(--a1)" stroke-width="1.9" fill="none" stroke-linecap="round" transform="translate(-.5 0)" />
        <path d={TUBE} stroke="rgba(255,255,255,.75)" stroke-width=".55" fill="none" stroke-linecap="round" transform="translate(-.95 0)" />
        <!-- the head: its knurled collar, the drilled shell with a finger lift, and the cartridge under it, its needle at the nose -->
        <g transform="translate(210.4 176.8) rotate(33.7)">
          <path d="M5 6 Q9.8 6.6 11.4 2.6" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="2.1" stroke-linecap="round" />
          <path d="M5 6 Q9.8 6.6 11.4 2.6" fill="none" stroke="var(--a1)" stroke-width="1.3" stroke-linecap="round" />
          <path d="M-.55 14.6 h1.1 l-.35 2.3 h-.4z" fill="#f6f2ea" />
          <path d="M-3.3 9 H3.3 V14 L2.2 15.4 H-2.2 L-3.3 14 Z" fill="var(--a2)" stroke="rgba(0,0,0,.55)" stroke-width=".5" />
          <path d="M-3 14.1 H3" stroke="rgba(255,255,255,.5)" stroke-width=".4" />
          <path d="M-3 0 H3 L5.3 4.4 V11.2 Q5.3 12.6 3.9 12.6 H-3.9 Q-5.3 12.6 -5.3 11.2 V4.4 Z" fill="url(#{id}h)" stroke="rgba(0,0,0,.6)" stroke-width=".6" />
          <path d="M-4.9 11 V4.5 L-2.8 .5 H2.8" fill="none" stroke="rgba(255,255,255,.34)" stroke-width=".45" />
          <path d="M-1.2 3.4 V6.4 M1.2 3.4 V6.4" stroke="rgba(0,0,0,.75)" stroke-width="1.1" stroke-linecap="round" />
          <!-- (the two screws that hold the cartridge) -->
          <circle cx="-2.9" cy="9" r="1.15" fill="#cfcac2" stroke="rgba(0,0,0,.6)" stroke-width=".35" />
          <circle cx="2.9" cy="9" r="1.15" fill="#cfcac2" stroke="rgba(0,0,0,.6)" stroke-width=".35" />
          <path d="M-3.6 9.4 L-2.2 8.6 M2.3 8.3 L3.5 9.7" stroke="rgba(0,0,0,.7)" stroke-width=".35" />
          <rect x="-3.2" y="-4" width="6.4" height="4.4" rx="1" fill="url(#{id}b)" stroke="rgba(0,0,0,.5)" stroke-width=".45" />
          <path d="M-2.1 -3.7v3.8M-1 -3.7v3.8M.1 -3.7v3.8M1.2 -3.7v3.8M2.2 -3.7v3.8" stroke="rgba(0,0,0,.32)" stroke-width=".4" />
        </g>
        <!-- the gimbal it tips in: a yoke, a pivot screw at either side, and the cap over the bearing -->
        <rect x="204.6" y="19.4" width="20.8" height="11.2" rx="3" fill="rgba(0,0,0,.35)" transform="translate(1 1.6)" />
        <rect x="204.6" y="19.4" width="20.8" height="11.2" rx="3" fill="url(#{id}y)" stroke="rgba(0,0,0,.55)" stroke-width=".5" />
        <path d="M206.4 20.2h17.2" stroke="rgba(255,255,255,.4)" stroke-width=".5" stroke-linecap="round" />
        <circle cx="207.3" cy="25" r="1.5" fill="url(#{id}b)" stroke="rgba(0,0,0,.6)" stroke-width=".4" />
        <circle cx="222.7" cy="25" r="1.5" fill="url(#{id}b)" stroke="rgba(0,0,0,.6)" stroke-width=".4" />
        <circle cx="215" cy="25" r="5.4" fill="url(#{id}c)" stroke="rgba(0,0,0,.5)" stroke-width=".6" />
        <circle cx="215" cy="25" r="3.5" fill="none" stroke="rgba(0,0,0,.22)" stroke-width=".5" />
        <ellipse cx="213.2" cy="22.9" rx="1.7" ry="1.1" fill="rgba(255,255,255,.75)" transform="rotate(-40 213.2 22.9)" />
      </g>
    </g>
  </svg>
</div>

<style>
  /* the draft's .vy and its parts, as they are */
  .vy {
    /* fixed colour: the brass arm (a record player keeps its own colours, as the record does) */
    position: relative;
    width: 100%;
    height: auto;
    aspect-ratio: 240/220;
    flex: none;
    transform-style: preserve-3d;
    --a0: #8c6a2a;
    --a1: #f0cf7e;
    --a2: #a7802f;
  }
  .vy[data-arm='silver'] {
    /* fixed colour: the silver arm */
    --a0: #6f747b;
    --a1: #f4f6f8;
    --a2: #9ba1a9;
  }
  .vy[data-arm='black'] {
    /* fixed colour: the black arm */
    --a0: #0e0d0c;
    --a1: #56504c;
    --a2: #1a1817;
  }
  .vy[data-arm='white'] {
    /* fixed colour: the white arm, enamelled */
    --a0: #b9b3a9;
    --a1: #fffdf8;
    --a2: #d3cdc3;
  }
  .vy[data-arm='copper'] {
    /* fixed colour: the copper arm */
    --a0: #7c3a22;
    --a1: #f3b08c;
    --a2: #a9583a;
  }
  /* the plinth: a box under the whole player, and a rubber mat on the platter under the record (fixed colours: a record
     player keeps its own) */
  .stand {
    position: absolute;
    inset: -2% -3%;
    transform: translateZ(-10px);
  }
  .mat {
    /* fixed colour: the platter's rubber mat, just wider than the record (the platter's box, as .plat, in the plinth's) */
    position: absolute;
    left: calc((4.17% + 3%) / 1.06);
    top: calc((4.55% + 2%) / 1.04);
    width: calc(83.33% / 1.06);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle, #2a2826 0 30%, #1a1918 31% 100%);
  }
  /* the platter itself, turned aluminium, and the dots round its edge that a strobe holds still at the right speed (so
     they do stand still) */
  .mat::before,
  .mat::after {
    /* fixed colour: metal */
    content: '';
    position: absolute;
    inset: -3.4%;
    border-radius: 50%;
    z-index: -1;
    background: conic-gradient(from 20deg, #8d8983, #e6e3dd 9%, #85817b 20%, #5d5a55 34%, #b5b1aa 48%, #ece9e3 58%, #7b7771 70%, #55524e 84%, #8d8983);
    box-shadow:
      0 0 0 1px rgba(0, 0, 0, 0.45),
      0 6px 14px rgba(0, 0, 0, 0.5);
  }
  .mat::after {
    /* fixed colour: the dots */
    inset: -2.6%;
    background: repeating-conic-gradient(rgba(20, 17, 15, 0.75) 0 1deg, transparent 1.3deg 2.7deg, rgba(20, 17, 15, 0.75) 3deg);
    box-shadow: none;
    -webkit-mask: radial-gradient(circle closest-side, transparent 97.6%, #000 98% 99.6%, transparent 100%);
    mask: radial-gradient(circle closest-side, transparent 97.6%, #000 98% 99.6%, transparent 100%);
  }
  .knobs {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .cap {
    /* fixed colour: brushed metal */
    fill: #cbc7c0;
    stroke: rgba(255, 255, 255, 0.55);
    stroke-width: 0.6;
  }
  .mark {
    fill: none;
    stroke: var(--paint);
    stroke-width: 0.7;
  }
  .post {
    /* fixed colour: black plastic */
    fill: #23201e;
    stroke: rgba(255, 255, 255, 0.2);
    stroke-width: 0.5;
  }
  .lever {
    /* fixed colour: polished metal */
    fill: none;
    stroke: #dcd9d3;
    stroke-width: 1.7;
    stroke-linecap: round;
  }
  .speed {
    /* fixed colour: printed on the buttons */
    fill: rgba(20, 17, 15, 0.75);
    font: 700 3.6px 'Manrope', sans-serif;
    text-anchor: middle;
  }
  /* the strobe's small red window, the red it throws on the platter's edge, and the speed's own little lamp: lit while the
     record turns */
  .lamp {
    /* fixed colour: a red lamp, out */
    fill: none;
    stroke: #5a201a;
    stroke-width: 1.5;
    stroke-linecap: round;
  }
  .led {
    /* fixed colour: the same, a small one */
    fill: #3b1512;
    stroke: rgba(0, 0, 0, 0.5);
    stroke-width: 0.35;
  }
  .glint {
    opacity: 0;
    transition: opacity 0.5s;
  }
  .lit .lamp {
    /* fixed colour: the lamp, lit */
    stroke: #ff6a4a;
  }
  .lit .run {
    /* fixed colour: lit */
    fill: #ff5a3c;
    stroke: rgba(255, 90, 60, 0.4);
    stroke-width: 1.3;
  }
  .lit .glint {
    opacity: 0.55;
  }
  .plat {
    display: grid;
    place-items: center;
    position: absolute;
    left: 4.17%;
    top: 4.55%;
    width: 83.33%;
    height: 90.9%;
    /* (above the platter, lifted whole: its layers lifted one by one were put together anew on every frame) */
    transform: translateZ(16px);
  }
  /* a 45: the smaller record in the middle of the platter */
  .plat > :global(.vinyl) {
    width: calc(var(--scale) * 100%);
  }
  /* the adapter that fills a 45's big hole: turned metal, a rim and the spindle through it. It lies still: what would
     show it turning is too small to see */
  .puck {
    /* fixed colour: aluminium */
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--scale) * 21.5%);
    aspect-ratio: 1;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    background:
      radial-gradient(circle, #f4f1ea 0 7%, #6d6963 10% 13%, transparent 15%),
      radial-gradient(circle, transparent 0 58%, rgba(0, 0, 0, 0.35) 61%, transparent 66%),
      conic-gradient(from 20deg, #d9d6d0, #8b8781, #e8e5df, #97938c, #d2cfc8, #85817b, #d9d6d0);
    box-shadow:
      0 0 0 0.5px rgba(0, 0, 0, 0.6),
      0 1px 3px rgba(0, 0, 0, 0.5);
    pointer-events: none;
  }
  .tarm {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    transform: translateZ(36px);
    pointer-events: none;
  }
  .arm {
    transform-box: view-box;
    transform-origin: 215px 25px;
    transition: transform 0.6s cubic-bezier(0.45, 0.05, 0.3, 1);
  }
  /* up, its shadow falls further off and fainter, and the arm comes a hair nearer */
  .shade {
    transform: translate(3px, 4.5px);
    transition:
      transform 0.24s ease-in,
      opacity 0.24s ease-in;
  }
  .up .shade {
    transform: translate(9px, 14px);
    opacity: 0.55;
    transition-duration: 0.16s;
    transition-timing-function: ease-out;
  }
  .lifts {
    transform-box: view-box;
    transform-origin: 215px 25px;
    transition: transform 0.24s ease-in;
  }
  .up .lifts {
    transform: scale(1.022);
    transition: transform 0.16s ease-out;
  }
  /* reduced motion: the arm moves without sweeping (the record stands still on its own) */
  @media (prefers-reduced-motion: reduce) {
    .arm,
    .shade,
    .lifts {
      transition: none;
    }
  }
</style>
