<script lang="ts" module>
  // A handful of line icons, drawn on a 24-unit grid.
  const PATHS = {
    back: 'M15 5l-7 7 7 7',
    forward: 'M9 5l7 7-7 7',
    search: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4.2-4.2',
    plus: 'M12 5v14M5 12h14',
    play: 'M8 5.5v13l11-6.5z',
    pause: 'M8 5h3v14H8zM13 5h3v14h-3z',
    next: 'M5 5.5v13l10-6.5zM16 5h2.5v14H16z',
    prev: 'M19 5.5v13L9 12zM5.5 5H8v14H5.5z',
    queue: 'M4 6h12M4 11h12M4 16h8M17 14v6l4-3z',
    crate: 'M4 9h16v10H4zM7 9V5h3v4M11 9V4h3v5M15 9V6h3v3',
    disc: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
    person: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
    shuffle: 'M3 7h3.5l10 10H20M3 17h3.5l3-3M13.5 10l3-3H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5',
    repeat: 'M5 11V9a3 3 0 0 1 3-3h11M16 3l3 3-3 3M19 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3',
    volume: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10',
    mute: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM16 10l4 4M20 10l-4 4',
  } as const
  export type IconName = keyof typeof PATHS
</script>

<script lang="ts">
  let { name, size = 18 }: { name: IconName; size?: number } = $props()
  const filled = $derived(name === 'play' || name === 'pause' || name === 'next' || name === 'prev')
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width={filled ? 0 : 1.8} stroke-linecap="round" stroke-linejoin="round">
  <path d={PATHS[name]} />
</svg>
