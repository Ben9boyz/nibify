# Handoff: 15 Dec 2026, the lock's end, and the Settings plan

Follows `2026-12-12-look-pages-bottom-bar.md`. Read `HANDOFF.md` and `CLAUDE.md` first.

## State

- Branch `claude/quirky-feynman-k63spt`: 38 commits on top of `main`, **not merged**, pushed.
  `npm run typecheck` passes; `npm test`: 631 pass, **5 fail, the same 5 as before this session** (fullscreen
  sleeve press, three in room.test.ts, sidebar "Lyrics opens the full-screen player"). `npm run build` passes.
- No vendor files changed on this branch.
- What the owner has seen and approved is **not known** from the log. Ask before merging.

## Done this session

1. **Bottom bar** (owner asked, built, not confirmed on Windows):
   - the bar and the library wear the Nibify sidebar's see-through floating card (`21cfe8a`);
   - sleeve and record at Spotify's own art size, 56 px (`a65e055`);
   - the play knob 34 px like its neighbours, on one middle line (`f667d04`, `f6ce009`);
   - play knobs follow the room: dark in a dark room, cream in a light one (`59c908d`).
2. **The lock's end (#7), `9555dc1`.** The owner: an album played to its end kept the lock. Cause: with repeat on,
   Spotify starts the album again after its last song; `hold()` took a song of the record for the record still
   playing. Spotify stopping, or the last song starting over, held it too. Now: the last song heard to its end and
   the music moving off it (first song again, the last one from its start, nothing, another song, another device)
   ends the lock. A skip back before the last song is heard out still counts as a skip. Unit tests in
   `test/lock.test.ts`, and one through the lock loop with repeat in `test/locks.test.ts`. **Not confirmed on Windows.**
3. **Settings redesign, planned, not built.** Grilled with the owner, spec **#21**, tickets **#22–#27**, all
   `ready-for-agent`.

## The Settings plan (#21)

- One rule: **a tab is a place on screen, headings inside are always Look → Behaviour → Layout**, empty ones left out.
  Tabs: **Room · Player · Library · 2D · 3D**. The lock stays in Player → Behaviour.
- **Lite mode** sits below the tabs, on every tab. It no longer overrides out of sight: on, it remembers and then
  *sets* 2D's "An album opens" to Spotify's page + **Fill the view**, and 3D's **Quality** to Low; both can be
  changed while it's on; off puts back what was there before Lite. It still takes blur off; it leaves glints, dust
  and sway alone.
- Settings opens on the tab of where you are (2D or 3D; Player or Library if opened from there), else Room.
- Only working options are shown. The turntable base control (`settings.deck`, used by full screen, control lost)
  comes back; "Modified Spotify"'s stale hint is fixed. "Everything else" buttons stay.
- 3D Quality is the shelf's own `cd-shelf:quality`, read only at its start: the owner wants it **live**, so a small
  listener in spotify-reimagined is allowed. List it in the PR.

## Tickets, in order (work the frontier)

- **#22** the five places and the heading order (prefactor), blocked by nothing
- **#23** Player: turntable base back, Modified's hint; **#24** 2D: Fill the view pill; **#25** 3D: Quality,
  live. All blocked only by #22, can run in parallel.
- **#26** Lite mode sets instead of overrides, blocked by #24 and #25
- **#27** whole-app check, report only, each finding its own `needs-triage` ticket; blocked by #26

Test seam for all of them: the panel through the ⚙ against the fake Spotify (prior art: `test/settings.test.ts`,
`test/lite.test.ts`). Tests that name the old tabs (Look, Listening), the lock tests included, move to the new ones.

## Next

1. Owner's Windows check of the lock fix and the bottom bar (lists below), then ask about merging into `main`.
2. Start #22.

## Owner's check lists (Windows, PowerShell 5, one command per line)

```
cd $HOME\nibify
git pull
npm run build
spicetify apply
```

- Lock: an album with repeat on, locked to the whole record, heard to its end: does the lock come off with "The
  record is over. The lock is off."? The same with repeat off. Next before the last song ends: still refused?
- Bottom bar: sleeve and record inside the bar; the play knob the size of its neighbours and on their line; knobs
  cream in a light room, dark in a dark one.

## Owner notes

Unchanged: short messages, read for intent. Nothing should pop or jump. `gh` on this Windows machine is at
`C:\Program Files\GitHub CLI\gh.exe` (not on PATH in Git Bash). A session elsewhere (out of credits) was also on the
lock; if it resumes, the fix is already in `9555dc1`.
