# 2. nibify keeps its own queue and hands Spotify one song at a time

**Status:** accepted (issue #5)

## Context

The design asks for a Spotify-like queue: drag to reorder, × to remove, Clear, and "Next from: <album>" after
it. Spotify's Web API queue can only be **added to** (`POST /me/player/queue`, niben's `spotify_enqueue`):
there is no way to reorder it, remove from it or clear it.

## Decision

nibify keeps the queue itself, in the window (`lib/queue.ts`, saved between launches). About ten seconds
before the current song ends, it hands the **first** queued song to Spotify's queue. Spotify then plays it
without a gap and goes back to the album or mix afterwards, exactly as with its own queue. When that song
starts, it leaves nibify's queue, and the next one waits for its turn.

- **Next** puts the first queued song on its way, then skips, so the queue comes before the album.
- **Double-clicking** a queued song drops the ones before it, hands it over and skips to it.
- The song already handed over is **fixed**. It can't be taken back from Spotify, so the drawer shows it as
  "Starting next", without × or drag, and nothing can be put ahead of it.

## Consequences

- Reordering, removing and clearing are instant and exact for everything but the one song on its way.
- Songs queued from another Spotify app (a phone) sit in Spotify's own queue, which nibify doesn't show.
- Handing over goes through `spotify_enqueue`, which niben allows during a listening lock (it doesn't switch
  what's playing). Skipping to it does not.
