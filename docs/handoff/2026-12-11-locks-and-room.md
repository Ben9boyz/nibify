# Handoff: 11 Dec 2026 (night), locks, devices, the room

Follows `2026-12-11-pressing.md`. Everything is on `main` and pushed. `npm run check` (440 tests) and `npm run build`
pass. Read `HANDOFF.md` and `CLAUDE.md` first.

## Done this session (see `git log --oneline 9f68ee9..main`)

- **#11, the record pressing:** closed.
- **Full screen:** it fades out as it closes, and the album bar skips to the song. `playAlbum` now sends `skipTo`
  with both uri and index.
- **#7, Intentional / Free and locks:** built and on `main`, **still open**. Waiting for the owner's full check;
  then close it with a Windows check list.
  - The rules are in `src/lib/lock.ts`: ported, plus `hold`, `step` and `canSkip`. The state lives in
    `src/lib/lock.svelte.ts`, which `extension.ts` starts.
  - The adapter wraps Spotify's `PlayerAPI.play` (`guardPlays`) and `skipToNext`, `skipToPrevious` and `seekTo`
    (`guardSkips`), so a play or skip on this computer is judged before it happens. As a fallback, the lock also
    watches what plays and puts the record back.
  - The pop-up start question (`src/parts/StartSheet.svelte`, ported from nibify-old) asks for:
    - the order;
    - the lock: none, whole album, or for a while;
    - skipping: not allowed (the default) or allowed inside the album.

    It appears only for an album's own play button. A song pressed plays without asking.
  - Tune the room → Room has:
    - Listening starts: Free / Intentional;
    - Lock is asked: as you press play, or in the sidebar after it starts;
    - Locking an album: opens full screen, or stays where you are;
    - The cover behind the room: blurred, or none.
  - Option-click on Intentional (or on the lock chip) copies a **lock report** (`lockReport`). It shows the context
    sources, the guards and Connect. Ask the owner for one whenever the lock "does nothing".
  - What the owner's reports showed (Spotify 1.3.13.2972):
    - `Player.data.context` can be empty. The context is now read from several places (`CONTEXTS` in
      `spicetify.ts`).
    - `ConnectAPI.state.activeDevice.isLocal` tells this computer from the others.
    - The guard was once not installed. It is now put back every 2 s.
  - The owner said the lock "works" after those fixes. The skip guard, the pop-up and full-screen-on-lock have not
    been confirmed.
- **Devices:** a "Playing on …" pill under the player (`adapter.playingOn`). Moving the music to another device
  works. Moving it **back to this Mac did not work**. `transferTo` now tries `ConnectAPI.pullToLocal` first, which
  is unconfirmed. If it still fails, the lock report's `spotifySays.connectWays` lists the ways Spotify offers.
- **The room:**
  - The playing cover is blurred behind the whole window. `coverColours` makes it as a picture; it is the
    `--nib-cover` layer in `--nib-paint`.
  - An album or playlist turned over into its page takes its own cover's colours (`ownRoom` and `paintOwn` in
    `room.svelte.ts`, applied in `sleeve.ts` and `twod/pull.ts`).
  - The 2D view remembers its tab (`nibTabs` in compact's `AccueilApp`; listed in `NIBIFY-CHANGES.md`).

## Since then (branch `claude/quirky-feynman-k63spt`, not yet merged into `main`; waiting for the owner's check)

1. **Pages readable in the room** (`src/lib/legible.ts`, `startLegible` in `extension.ts`): every Spotify page but the
   2D/3D views. On a light page (own room or the room's) white text gets `nib-ink`, pale grey `nib-muted`, small dark
   grey pills `nib-chip`; wide coloured bands near the top (Spotify's header wash) get `nib-wash` and are cleared, on
   any page. Found by colour and place, not class names. Spotify's other pages (What's New, search…) now lie on the
   room instead of Spotify's black (owner's screenshot). Harness: `__drive()`, `__whatsNew()`, `legible.cjs`.
2. **Friend Activity** (`letFriendsShow`): the press itself now counts (on, off with the next press, off when Spotify
   closes the panel or goes back to Now Playing). Option-click on the top bar's button copies a report
   (`panelReport` in `panel.ts` and the adapter). If it still fails, ask for that report.
3. **Drop-downs** (`src/lib/menus.ts`): each `[role=menu]`/`[role=listbox]` portal is caught as it opens, its snug box
   marked `nib-menu` with the open page's own tokens copied on (or the room's), then run through `makeLegible`.
   Harness: `__menu()`, `menu.cjs`.

## Open: fix these next (done above, unconfirmed) (the owner's last report, with a screenshot of the playlist "Drive")

1. **The opened playlist page is hard to read.**
   - Its own room came out light, but the song titles are nearly invisible: very light text on the light ground.
     The artist line and the times are fine.
   - The header band (cover, title "Drive", play button row) is Spotify's own dark blue. It has neither the page's
     room nor the light ground.
   - So the light rules for `[data-nib-page='light']` in `src/theme/nibify.css` don't reach the titles. The titles
     likely use another Spotify variable or class: check `--text-base` against `encore-text` and the title link's
     own colour. Spotify's header colour wash (`main-entityHeader-backgroundColor`, `[data-testid='background-image-color']`
     and the like) isn't cleared either.
   - Find the parts by what they are (as `markSleeveParts` does), not by class names: the owner's Spotify lacks
     most of the theme-known names.
   - Check in `dev/sleeve-harness` with made-up class names (`anon.cjs`), then ask the owner for a screenshot.
2. **Friend Activity still does nothing.**
   - `letFriendsShow` in `src/spotify/panel.ts` looks for a heading or `aria-label` saying "Friend Activity" in
     the right panel. Either Spotify names it otherwise, or pressing the button doesn't open it in the right panel
     at all (the sidebar keeps Now Playing forced open: `keepInRightPanel` calls `showNowPlayingPanel`, which may
     switch it straight back).
   - Ask for a report: add Option-click on the top bar's Friend Activity button, or a section in the lock report,
     listing what the right panel holds (children, headings, aria-labels; no names).
3. **Spotify's drop-downs should match the background.** This covers its context menus, "Custom order" and the
   sort menu.
   - In the room they should take the room's tokens. Inside a page with its own colours they should take that
     page's (`data-nib-page`).
   - Spotify's menus are portals at the end of `<body>`, so they don't inherit the page's tokens. Set the tokens
     on the menu when it opens (watch for Spotify's menu or tippy roots), from the open page if there is one.
4. Then the owner's check of #7, and close it.

## Owner notes

- They test on a Mac; the check lists in tickets are for Windows (PowerShell, one command per line).
- Update on the Mac, one line at a time: `cd ~/nibify`, `git pull`, `bash scripts/install.sh`, then quit Spotify
  with Cmd+Q and open it again. A report without `contexts` or `play` in it came from an old build.
- They write short, fast messages: read for intent. They care that nothing pops or jumps.
