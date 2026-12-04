<script lang="ts">
  import type { Account } from '@shared/types'

  let { onlogin }: { onlogin: (a: Account) => void } = $props()

  let username = $state('')
  let password = $state('')
  let busy = $state(false)
  let error = $state<string | null>(null)

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    if (!password) {
      error = 'Type your password.'
      return
    }
    busy = true
    error = null
    const r = await window.nibify.login(username, password)
    busy = false
    if (r.ok) onlogin(r.value)
    else error = r.error
  }
</script>

<main>
  <form class="sleeve" onsubmit={submit}>
    <div class="record vinyl" aria-hidden="true"></div>
    <h1>nibify</h1>
    <p class="lede">Log in with your niben account. Your Spotify comes along from there.</p>

    <label>
      <span>Username</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value={username} autocomplete="username" autofocus spellcheck="false" />
    </label>
    <p class="hint">Leave it empty if you're the site owner.</p>

    <label>
      <span>Password</span>
      <input type="password" bind:value={password} autocomplete="current-password" />
    </label>

    {#if error}<p class="error" role="alert">{error}</p>{/if}

    <button class="go" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
  </form>
</main>

<style>
  main {
    min-height: 100%;
    display: grid;
    place-items: center;
    padding: 24px 16px;
  }
  .sleeve {
    position: relative;
    margin-top: 70px;
    width: min(380px, 100%);
    background: linear-gradient(160deg, #3b2c1f, var(--card) 55%);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 34px 28px 28px;
    box-shadow: 0 30px 60px -30px #000c;
    display: grid;
    gap: 10px;
  }
  /* the record peeking out of the top of the sleeve */
  .record {
    position: absolute;
    left: 50%;
    top: -86px;
    width: 150px;
    height: 150px;
    margin-left: -75px;
    z-index: -1;
    animation: rise 900ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  h1 {
    margin: 0;
    font: italic 600 40px/1 var(--serif);
    letter-spacing: -0.01em;
    color: var(--brass);
  }
  .lede {
    margin: 0 0 8px;
    color: var(--ink-2);
  }
  label {
    display: grid;
    gap: 4px;
  }
  label span {
    font-size: 12px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  input {
    font: inherit;
    color: var(--ink);
    background: var(--bg-2);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 10px 12px;
  }
  input:focus {
    border-color: var(--brass);
    outline: none;
  }
  .hint {
    margin: -4px 0 4px;
    font-size: 13px;
    color: var(--ink-3);
  }
  .error {
    margin: 0;
    color: var(--danger);
  }
  .go {
    margin-top: 8px;
    background: var(--brass);
    color: var(--brass-ink);
    border: 0;
    border-radius: 999px;
    padding: 11px;
    font-weight: 650;
    cursor: pointer;
  }
  .go:disabled {
    opacity: 0.6;
    cursor: progress;
  }
  @keyframes rise {
    from {
      transform: translateY(50px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .record {
      animation: none;
    }
  }
</style>
