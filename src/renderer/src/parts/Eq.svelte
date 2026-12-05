<script lang="ts">
  // The playing mark: three bars that bounce while the song plays and hold still when it's paused (app.css .eq).
  let { playing }: { playing: boolean } = $props()
</script>

<span class="eq" class:paused={!playing} aria-hidden="true"><i></i><i></i><i></i></span>
