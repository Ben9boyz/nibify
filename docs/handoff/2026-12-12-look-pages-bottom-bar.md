# Handoff: 12 Dec 2026, look, pages, the bottom bar

Follows `2026-12-11-locks-and-room.md`. Read `HANDOFF.md` and `CLAUDE.md` first.

## State

- Branch `claude/quirky-feynman-k63spt`: 30 commits on top of `main` (`6f13827`), **not merged**, pushed.
  `npm run check` (502 tests) and `npm run build` pass.
- No vendor files changed on this branch (spotify-reimagined and compact untouched).
- **#7 is still open.** The owner has not done the full check yet (skip guard, start pop-up, full screen on lock).
- What the owner has seen and approved is **not known** from the log. Ask before merging.

## Done on the branch (`git log --oneline main..claude/quirky-feynman-k63spt`)

1. **The three fixes from the last handoff**, built, not confirmed:
   - pages readable in the room (`src/lib/legible.ts`);
   - Spotify's drop-downs take the room's or the page's tokens (`src/lib/menus.ts`);
   - Friend Activity: Spotify now calls it **Listening activity**. The sidebar steps aside only once the panel is
     in, and comes back at once when it closes. The panel lies on the room, rounded, with a hairline
     (`src/spotify/panel.ts`).
2. **Robustness:** one part failing to start no longer takes the sidebar and the locks with it. Quitting Spotify
   lifts the lock; a reload keeps it (#7).
3. **The room and the accent:**
   - the playing cover, blurred, is the background, veiled in the room's colour (blurred, faint glow, or none);
   - the accent is the cover's most common, most saturated colour, kept 3:1 against a light room;
   - Spotify's black stays black; its own coloured buttons keep their colours.
4. **Settings:** Look, Listening, 2D, 3D, full window height. Look is one choice: Album, Spotify or Custom. Only
   Custom shows the parts.
5. **Pages:**
   - they float only when pulled out of the 2D view; ✕ flies home, an arrow goes one back;
   - an artist's photo fades as the page scrolls; the top bar is glass over the blur;
   - a playlist reads its picture from the https form of `spotify:image` / `spotify:mosaic`;
   - a pop-up over a page (an artist's About) is frosted glass; the sidebar's About the artist opens the whole About.
6. **The bottom bar** (Spotify's bottom-bar mode): sleeve and record 76 px; controls in the sidebar's style (dark
   play knob, round muted buttons, brass progress and volume); the right panel is a rounded panel in the room's
   accent.
7. **Report button** at the top of the window (`src/lib/devreport.ts`, `wholeReport`): copies the whole window as a
   tree of names, boxes and what hides each part. Pictures by host only, no names. **Remove it before nibify is
   called done.**

## Next

1. Ask the owner what still looks wrong, with a Report or a screenshot.
2. Owner's check of this branch, then merge into `main`.
3. Owner's full check of #7, then close it with a Windows check list.

## Owner notes

Unchanged from the last handoff: they test on a Mac (`cd ~/nibify`, `git pull`, `bash scripts/install.sh`, then
Cmd+Q Spotify and reopen); ticket check lists are for Windows, PowerShell 5, one command per line. Short messages:
read for intent. Nothing should pop or jump.
