# 1. The niben session lives in the main process

**Status:** accepted (issue #1)

## Context

nibify is its own desktop app, but all Spotify access goes through the niben server (`api.php`): it holds
the OAuth tokens and does every `spotify_*` call. The server's auth was built for the website:

- a PHP session cookie (`niben_admin`), `SameSite=Lax`, ending after 8 hours without use;
- every write needs the header `X-Niben: 1`;
- some reads (`spotify_public`) need no session and answer for "the room being shown", which falls back to
  the site owner's room when there is no session.

A window loaded from the app's own origin can't rely on the browser sending that cookie to niben.no.

## Decision

The main process talks to niben, not the window. It keeps its own cookie jar, sends `X-Niben: 1` on
every call, and the window reaches it only through `window.nibify` (IPC).

- **Restarts:** the cookies and the account's room id are saved in the app's data folder. The password is
  saved too, but only when the OS can encrypt it (Electron `safeStorage`: Keychain / DPAPI).
- **Lapsed sessions:** on a 401, the client checks `me`. Only if the session is really gone does it log in
  again, once, with the saved password. A 401 for another reason (e.g. Spotify not connected) is passed on.
- **No silent room fallback:** replies that carry a `room` are checked against the account's own room. A
  mismatch means the session lapsed: log in again once, or fail with `session_lost`. Never show another
  room's library.
- The site owner logs in with an empty username (the admin `login` action), everyone else with
  `user_login`.

No server change was needed.

## Consequences

- The window never sees a cookie or the password.
- Keeping the password (encrypted) is what makes "stay logged in" work past 8 hours. Without OS encryption,
  nibify keeps only the cookie and asks for the password again once the session ends.
- A small token endpoint on niben (long-lived, revocable device tokens) would remove the need to keep the
  password. Worth doing if more people than the owner use nibify.
