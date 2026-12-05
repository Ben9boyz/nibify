<script lang="ts">
  // A shelf that isn't built yet: says so plainly instead of pretending.
  let { title, line }: { title: string; line: string } = $props()
</script>

<section class="soon">
  <h1>{title}</h1>
  <div class="empty">
    <span class="vinyl" aria-hidden="true"></span>
    <p>{line}</p>
  </div>
</section>

<style>
  h1 {
    margin: 18px 0 24px;
    font: 500 44px/1.05 'Fraunces', serif;
  }
  .empty {
    display: flex;
    align-items: center;
    gap: 20px;
    max-width: 560px;
    padding: 22px;
    border: 1px dashed var(--line);
    border-radius: 10px;
    color: var(--muted);
  }
  .vinyl {
    flex: none;
    width: 64px;
    height: 64px;
    opacity: 0.7;
  }
  p {
    margin: 0;
  }
</style>
