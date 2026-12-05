<script lang="ts">
  // A mix CD in its jewel case: the hinge down the left, the cover behind the clear lid, the disc sliding out to
  // the right (further when `out`, turning when `spinning`). Its name is written on a strip of paper in marker.
  import Cover from './Cover.svelte'

  let { image, title, out = false, spinning = false }: { image: string | null; title: string; out?: boolean; spinning?: boolean } = $props()
</script>

<span class="jewel" class:out>
  <span class="disc cd" class:spin={spinning} aria-hidden="true"></span>
  <span class="case">
    <Cover src={image} {title} class="inlay" />
    <b class="jname" aria-hidden="true">{title}</b>
    <span class="hinge" aria-hidden="true"></span>
    <span class="lid" aria-hidden="true"></span>
  </span>
</span>

<style>
  .jewel {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 1;
    container-type: inline-size;
  }
  .disc {
    position: absolute;
    inset: 5%;
    translate: 16% 0;
    transition: translate 420ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .jewel.out .disc {
    translate: 28% 0;
  }
  .case {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 3px;
    box-shadow:
      0 18px 34px -18px #000,
      inset 0 0 0 1px #ffffff2a;
    overflow: hidden;
  }
  .case :global(.inlay) {
    width: 100%;
    height: 100%;
    font-size: 40cqi;
  }
  /* the draft's .jname: the mix's name in marker on a paper strip */
  .jname {
    position: absolute;
    left: 14%;
    right: 5%;
    bottom: 6%;
    z-index: 1;
    background: #f4efe3;
    color: #1a1714;
    font: 400 clamp(6px, 7.4cqw, 18px) / 1.25 'Permanent Marker', cursive;
    padding: 1.5cqw 2.5cqw;
    border-radius: 1px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transform: rotate(-1.5deg);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
  }
  /* the case's ribbed hinge */
  .hinge {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 8%;
    background:
      repeating-linear-gradient(180deg, #ffffff22 0 2px, #00000033 2px 5px),
      linear-gradient(90deg, #00000066, #ffffff18);
  }
  /* the clear lid catches the light */
  .lid {
    position: absolute;
    inset: 0;
    background: linear-gradient(125deg, #ffffff30, transparent 32%, transparent 70%, #ffffff12);
    pointer-events: none;
  }
</style>
