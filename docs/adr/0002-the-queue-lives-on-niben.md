# 2. The queue lives on niben; Spotify is handed one song at a time

**Status:** accepted (issue #5)

## Context

The design asks for a Spotify-like queue: drag to reorder, × to remove, Clear, and "Next from: <album>" after
it. Spotify's Web API queue can only be **added to** (`POST /me/player/queue`): there is no way to reorder it,
remove from it or clear it.

niben already has the answer, built for the website (`src/composables/music/useQueue.ts` there, switched off
behind `CUSTOM_QUEUE = false` for now): a queue kept on the server per account (`myqueue_get` / `myqueue_set`),
of which Spotify only ever holds the next song, handed over once by `myqueue_send`. That call refuses to send
the same song twice for the same "after" (the song playing when it was sent), however many devices ask.

## Decision

nibify uses that queue (`lib/queue.ts` for the rules, `lib/queue.svelte.ts` for the driver):

- The list is niben's. It is loaded at login and when the window comes back into view, and saved shortly after
  each change, so it is the same on every device.
- About 15 seconds before the current song ends, the first queued song goes to `myqueue_send`. Spotify plays it
  without a gap and goes back to the album or mix afterwards, as with its own queue.
- A sent song **arrives** when it plays and isn't the song that played when it was sent. If it is the same song
  (queued twice in a row), it arrives once that song has started over. Then it leaves the queue. A hand-off
  that never arrives is let go after 25 minutes.
- The song on its way is **fixed**: no ×, no drag, nothing ahead of it. It can't be taken back from Spotify.
  Which song was sent (and when) is remembered on this computer, so a relaunch never sends it twice.
- **Next** waits for the queued song to be on its way, then skips. **Double-click** sends the chosen song, and
  only then drops the songs before it.
- The driver runs from login to logout. Electron's background throttling is off, so hand-offs stay on time
  with the window hidden.

## Consequences

- Reordering, removing and clearing are instant and exact for everything but the one song on its way.
- Songs queued from another Spotify app (a phone) sit in Spotify's own queue, which nibify doesn't show.
  The website, while `CUSTOM_QUEUE` is off there, still adds to Spotify's own queue.
- `myqueue_send` is allowed during a listening lock (it doesn't switch what's playing); skipping is not.
  Intentional mode (#16) decides whether queued songs may play during a locked record.
