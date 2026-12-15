# Handoff

Latest session notes: `docs/handoff/2026-12-15-lock-end-and-settings-plan.md` (the lock's end fixed; Settings plan #21, tickets #22–#27), after `docs/handoff/2026-12-12-look-pages-bottom-bar.md` (branch not merged yet; #7 closed), after `docs/handoff/2026-12-11-locks-and-room.md` (locks, devices, the room), after `docs/handoff/2026-12-11-pressing.md` (#11, the record pressing), after `docs/handoff/2026-12-11-right-click-and-pages.md` (going home, the page on the record, playlists' right-click), after `docs/handoff/2026-12-11-sleeve-and-flip.md` (the sleeve, the flip, #10).

Start here. The spec is issue #1, and the tickets are #2–#11, all labelled `ready-for-agent`.

## Order (work the frontier: a ticket whose blockers are all closed)

- #2 Foundation, blocked by nothing
- #3 Sidebar, first version, blocked by #2
- #4 Sidebar, complete; #5 2D/3D switch; #6 Room colour; #10 Full-screen player. All are blocked only by #3 and can run in parallel (about 3 agents at most).
- #7 Locks, blocked by #4 and #6
- #8 2D covers, blocked by #6
- #9 2D drop-down, blocked by #8
- #11 Pressing, blocked by #6 and #10

## Loop per ticket

1. Build it on its own branch or worktree, with tests against the fake Spotify adapter.
2. Have it reviewed once, fix what the review finds, then merge into `main` and push.
3. Post a closing comment on the ticket with the owner's Windows check list, then close it.

## Sources

- https://github.com/WhiteRafalicu/spotify-reimagined (MIT): the 3D CD shelf, a custom app called `cd-shelf` plus a small extension. It hides the left sidebar, redirects Home to `/cd-shelf`, puts a spinning CD on the bottom bar, and its TV reads the canvas `<video>` from the right panel.
- https://github.com/Simon-Gaspar/spicetify-compact (shared with its author's permission): theme `Compact`, extensions `accueil-core.js` and `lecture-core.js`, custom apps `accueil` (2D home) and `lecture` (full screen, removed in #10), and an xpui row-height patch. It redirects Home to `/accueil`.
- `Ben9boyz/nibify-old`: the old Electron/Svelte app. The parts to port are under `src/renderer/src/parts` and `src/renderer/src/lib`. The unfinished branches `ticket-36` and `avatar` are kept there for reference only.
