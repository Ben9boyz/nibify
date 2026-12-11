# Handoff: 11 Dec 2026, the sleeve, the flip and the full-screen player

For the next agent. Read `HANDOFF.md` (ticket order, the build–review–merge loop) and `CLAUDE.md` first; this note
covers only what happened in this session and where things stand.

## Where things stand

Everything is on `main` and pushed (last merge `d3e4b35`). `npm run check` (typecheck plus 378 tests) and
`npm run build` pass. Work was done on a branch per change, merged with `--no-ff` into `main`, and pushed, as the
history shows.

Done this session (read the commits for the detail; `git log --oneline 0ca1a81..d3e4b35`):

- **#10, the full-screen vinyl player:** closed. The close comment carries the owner's Windows check list:
  https://github.com/Ben9boyz/nibify/issues/10.
- **Spotify's album, playlist and artist pages float in a sleeve over the room** (`src/lib/sleeve.ts`, the
  `nib-sleeve` rules in `src/theme/nibify.css`).
- **Tune the room → Album opens has three choices** (`src/lib/settings.svelte.ts`, `src/parts/RoomTab.svelte`):
  - `drop`: the drop-down (the default).
  - `pull`: "Spotify's page". The cover turns over into Spotify's own page (`turnOver` and `flip()` in
    `src/lib/fly.ts`).
  - `sleeve`: "Nibify's sleeve". The original pulled-out flip, restored from before `b6cb91f` (`src/twod/pull.ts`).
- **Under Spotify's page, the 2D view stays visible as a still copy** (`homeUnder` in `src/lib/sleeve.ts`). It is
  copied before anything changes, lined up to the pixel, dimmed by a fading glass layer (`.nib-home-under::after`),
  and kept on top while going home, until the real 2D view has its covers again. The record then turns home into the
  copy's slot (`data-nib-was`, `HOME_LANDED`).
- **Spotify's top bar and its sticky column names are found by what they are**, not by class name (the owner's
  Spotify has none of the theme-known names), and dressed for the sleeve: `markSleeveParts` → `nib-topbar` and
  `nib-colheads`.
- **The private-repo rule was dropped:** spicetify-compact's author gave permission (`vendor/spicetify-compact/SOURCE.md`).

## Not verified on real Spotify

None of the sleeve and flip work has been seen running in Spotify by an agent; only by the owner, through
screenshots and screen recordings. Their last message said the top bar and the column band "still look the same".
That was before `8ec5104` (finding them by what they are). First thing: ask whether that fixed it, and ask for a
screenshot scrolled a little way down a playlist.

Owner-reported symptoms fixed this session, and so worth re-checking if they come back:

- a jump in the dim
- a cover flash at the end of the turn
- the 2D view hopping, or reloading blank, on the way home
- a slow way home

Tools for checking:

- **The owner sends macOS screen recordings** (`.mov`, uploaded to `/mnt/user-data/uploads/…`). Pull frames with
  ffmpeg, for example `-vf "fps=15,crop=…,scale=480:-1,drawtext=text='%{pts\:flt}'…,tile=4x5"`. That is how every
  bug this session was found.
- **`dev/sleeve-harness/`** is a stand-in Spotify window with compact's and nibify's styles, a scrolled 2D grid and
  Spotify's swaps. Each script prints numbers or writes PNGs: `run.cjs` (does anything move), `fade.cjs` (the dim,
  frame by frame), `both.cjs` (open and Back), `anon.cjs` (made-up class names), `timing.cjs`. To start it, see its
  `vite.config.mjs`. It is not Spotify: say so whenever you show its pictures.
- **The owner's Mac is not connected.** `list_computer_folders` was empty all session. They were told how to add
  `~/nibify` (Claude desktop app → Settings → Claude Code → Remote Control). If it shows up, request it and look at
  the real thing.

Owner's update command on the Mac (Terminal, one line at a time): `cd ~/nibify`, `git pull`,
`bash scripts/install.sh`.

## Open bug: going home from an album opened near the top of the 2D view scrolls it down

Reported by the owner at the very end of the session and not yet investigated. Album opens is set to Spotify's page.
When the album was opened from a card near the top of the 2D view, going back leaves the 2D view scrolled down. From
a card in the middle of the grid, it comes back right. The owner thinks it's to do with the scrolling.

Where to look, all in `src/lib/sleeve.ts`, `homeUnder`:

- `match()` runs just before the still copy fades out. It scrolls the real 2D view so that the mark card sits where
  the copy shows it.
- The mark is the first card whose bottom is below the view's top.
- `align()` may also have moved the copy (`copy.style.translate`) on the way in.

Suspects:

1. Near the top, `align()` shifted the copy (for example by the 2D header's height, or by a nudge as Spotify's page
   came in), and `match()` then scrolls the real view to follow that shift.
2. `match()` walks up to the wrong scroller. The real view's scroll node isn't scrollable yet while compact is still
   drawing, so it scrolls an ancestor instead.
3. compact puts its own scroll back after `match()` has run.

Reproduce in `dev/sleeve-harness` by opening a card in the first row with the grid scrolled to 0. `both.cjs` scrolls
the grid to 62 and opens card 8; change it to scroll to 0 and open card 1. Log the copy's `translate`, the scroller
`match()` picks, and `scrollTop` before and after. The owner can send a screen recording if the stand-in doesn't
show it.

## Next

1. Fix the scroll bug above.
2. Confirm the sleeve's top bar and column names on the owner's Spotify, and fix from their screenshot.
3. **#11, the record pressing** (https://github.com/Ben9boyz/nibify/issues/11). Unblocked, and it builds straight on
   `src/parts/Turntable.svelte` and `src/parts/Vinyl.svelte` (`press`, `labelStyle`) from #10.
4. **#7, Intentional / Free and locks** (https://github.com/Ben9boyz/nibify/issues/7). The full-screen player has a
   spot waiting for the lock chip (see the header comment in `src/parts/FullScreen.svelte`).

## The owner

- They write short, fast messages with typos; read for intent, and ask when it is truly ambiguous.
- Their standing preference is to be creative over doing what's normal: expression matters most.
- They care about the motion feeling right: no pops, no blank frames, no jumps.

## Suggested skills

- `mattpocock-skills:diagnosing-bugs`: for the next "it still pops" or "it still looks the same" report.
- `mattpocock-skills:tdd`: for #11 and #7; the repo drives behaviour through the fake adapter (`src/spotify/fake.ts`).
- `mattpocock-skills:code-review`: the HANDOFF loop asks for one review per ticket before merging.
- `design-skills:interaction-design`: for the motion and the sleeve's details.
- `run`: if the owner's Mac gets connected and Spotify can be driven.
