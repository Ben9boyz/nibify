# nibify

**niben music**: a desktop app that replaces Spotify for listening, and makes it a bit more thoughtful.
Records in crates, mixes as burned CDs, a turntable when you're really listening.

nibify is its own app. It only talks to the **niben server** (`api.php` on niben.no), which already holds
the Spotify connection: OAuth, tokens and every `spotify_*` action. You log in with your niben account and
your Spotify comes along.

## Run it

```bash
npm install
npm run dev
```

The window opens with a login. Use your niben username and password. As the site owner, leave the
username empty and type the admin password.

Point it at another niben server (e.g. a local `php -S` copy of niben's `public/`) with
`NIBEN_URL=http://127.0.0.1:8099 npm run dev`.

**Playback inside the app** uses Spotify's Web Playback SDK, so it needs:

- Spotify Premium on the account connected to niben
- the niben Spotify connection made with the `streaming` permission (the app tells you if it wasn't)
- castlabs Electron (already the `electron` dependency here) for Widevine, **VMP-signed**: Spotify only
  hands its DRM licence to a build it trusts, otherwise every song starts, fails and skips. Once per
  machine, and again after each `npm install` that changes Electron:

  ```bash
  python3 -m pip install --upgrade castlabs-evs
  python3 -m castlabs_evs.account signup
  npm run sign:dev
  ```

  `signup` creates a free castlabs EVS account (already have one? use `reauth` instead), and
  `sign:dev` signs `node_modules/electron` for `npm run dev`.

  Packaged builds are signed by the packaging step (issue #2).

## How it fits together

| | |
|---|---|
| `src/main/` | The Electron main process. `niben.ts` is the niben client (why it works this way: `docs/adr/0001-niben-session-in-the-main-process.md`): it keeps the session cookie itself, sends `X-Niben: 1`, and logs in again on its own when the server's 8-hour session runs out. `vault.ts` keeps that session between launches, encrypted by the OS (Keychain / DPAPI). The password is only kept when the OS can encrypt it. |
| `src/preload/` | `window.nibify`: the only bridge between the window and the main process. |
| `src/renderer/` | The window (Svelte 5). `lib/player.svelte.ts` is the in-app Spotify player; `lib/queue.ts` is the queue (kept on niben) (why: `docs/adr/0002-the-queue-lives-on-niben.md`). |
| `src/shared/types.ts` | What the window and the main process say to each other. |

## Checks

```bash
npm run check       # lint + typecheck + unit tests
npm run test:e2e    # builds, then drives the real app against a fake niben server
                    # (Linux without a display: xvfb-run -a npm run test:e2e)
```

`test/fakeNiben.ts` is a small stand-in for `api.php` with the same rules (session cookie, `X-Niben`,
`{error}` replies, the owner and user logins). Unit tests call it directly. The e2e run serves it over
HTTP and swaps Spotify's player script for a fake, so the path from login to "play this record on this
device" is tested without Spotify.

Work is tracked in this repo's GitHub Issues (see `CLAUDE.md`).
