<!--
  Settings → Cloud sync: logging in, and what that does (lib/niben). Nothing here is needed: logged out, nibify keeps all it
  keeps on this computer.
-->
<script lang="ts">
  import { logIn, logOut, niben, SITE, syncNow, type Trouble } from '../lib/niben.svelte';

  let { login = logIn, logout = logOut, sync = syncNow }: { login?: typeof logIn; logout?: typeof logOut; sync?: typeof syncNow } = $props();

  let user = $state('');
  let password = $state('');
  let trying = $state(false);
  let wrong = $state('');
  let now = $state(Date.now());
  $effect(() => {
    void niben.at;
    now = Date.now();
  });

  const TROUBLE: Record<Trouble, string> = {
    '': '',
    offline: 'You’re offline. It’s sent when you’re back.',
    failed: 'Couldn’t reach niben.no. It’s tried again by itself.',
    full: 'Your log on niben.no is full. New plays stay on this computer.',
    loggedOut: 'This computer was logged out on niben.no. Nothing here is lost.',
  };
  const ago = (min: number) => (min < 1 ? 'just now' : min < 60 ? `${min} min ago` : 'over an hour ago');
  const said = $derived(
    niben.busy ? (niben.left > 1000 ? `Sending your plays, ${niben.left.toLocaleString('en')} left…` : 'Syncing…') : TROUBLE[niben.trouble] || (niben.at ? `Synced ${ago(Math.floor((now - niben.at) / 60_000))}.` : 'Syncs in a moment.'),
  );

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (trying || !user.trim() || !password) return;
    trying = true;
    wrong = await login(user.trim(), password);
    trying = false;
    if (!wrong) password = '';
  }
</script>

{#if niben.user}
  <section>
    <h4>Your niben.no account</h4>
    <div class="line">
      <span class="what">{niben.user}<small role="status">{said}</small></span>
      <button type="button" class="quiet" aria-disabled={niben.busy} onclick={() => void (niben.busy || sync())}>Sync now</button>
    </div>
    <div class="line">
      <span class="what">Log out on this computer<small>What’s here stays here, and what’s on niben.no stays there.</small></span>
      <button type="button" class="quiet" onclick={() => void logout()}>Log out</button>
    </div>
  </section>
{:else}
  <section>
    <h4>Log in to niben.no</h4>
    <p>Optional. Keeps your stats and settings on niben.no too, the same on every computer you log in on.</p>
    {#if niben.trouble === 'loggedOut'}<p class="wrong">{TROUBLE.loggedOut}</p>{/if}
    <form onsubmit={submit}>
      <label>Username<input type="text" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" bind:value={user} /></label>
      <label>Password<input type="password" name="password" autocomplete="current-password" bind:value={password} /></label>
      <p class="wrong" role="alert">{wrong}</p>
      <div class="line">
        <a href={SITE} target="_blank" rel="noopener">Make an account</a>
        <button type="submit" disabled={trying || !user.trim() || !password}>{trying ? 'Logging in…' : 'Log in'}</button>
      </div>
    </form>
  </section>
{/if}
<section>
  <h4>What’s kept there</h4>
  <div><ul>
    <li>Every play in Stats: the song, when, and for how long. Delete plays here and they’re deleted there too.</li>
    <li>Your pins and Listen later.</li>
    <li>Your settings and your own themes, but not the size of covers or the library on the left.</li>
  </ul></div>
  <p>Others can’t see it, unless you choose to show your year there. nibify works the same without it, and offline.</p>
</section>

<style>
  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 28px;
  }
  .what {
    display: grid;
    gap: 3px;
    font-weight: 600;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small,
  p,
  li {
    color: var(--set-said, var(--nib-muted));
    font-weight: 500;
    line-height: 1.5;
  }
  small {
    font-size: 0.89em;
  }
  p,
  ul {
    margin: 0;
    font-size: 0.93em;
  }
  ul {
    display: grid;
    gap: 7px;
    padding-left: 18px;
  }
  form {
    display: grid;
    gap: 14px;
  }
  label {
    display: grid;
    gap: 6px;
    font-weight: 600;
  }
  input {
    box-sizing: border-box;
    width: 100%;
    height: 44px;
    padding: 0 14px;
    border: 1px solid var(--nib-line);
    border-radius: 12px;
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 500 1em 'Manrope', sans-serif;
  }
  .wrong {
    color: var(--nib-ink);
    font-weight: 600;
  }
  .wrong:empty {
    display: none;
  }
  a {
    color: var(--nib-ink);
    font-size: 0.93em;
    font-weight: 600;
    text-underline-offset: 3px;
  }
  button {
    flex: none;
    padding: 10px 22px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-brass);
    color: var(--nib-on-brass);
    font: 700 0.9em 'Manrope', sans-serif;
    cursor: pointer;
    transition: background 0.15s;
  }
  .quiet {
    padding: 10px 18px;
    background: var(--nib-glass2);
    color: var(--nib-ink);
    font-weight: 600;
  }
  .quiet:hover {
    background: color-mix(in srgb, var(--nib-ink) 20%, transparent);
  }
  button:is(:disabled, [aria-disabled='true']) {
    opacity: 0.5;
    cursor: default;
  }
  :is(button, input, a):focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
</style>
