# Handoff: 11 Dec 2026 (later), going home, the page on the record, playlists' right-click

Follows `2026-12-11-sleeve-and-flip.md`. Everything is on `main` and pushed; `npm run check` (378 tests) and
`npm run build` pass.

## Done

- **Going home from the top of the 2D view scrolled it down** (the open bug in the earlier note): `match()` ran twice,
  the second time after the still copy had gone, measuring it at the very top. Once only, never against a detached
  copy (`src/lib/sleeve.ts`). Repro: `node dev/sleeve-harness/top.cjs 0 1 none`.
- **The page goes home with the record:** a still copy of Spotify's page (`pageStill` in `src/lib/fly.ts`, the
  `.nib-page-still` stand-in main view that the sleeve's CSS also dresses) lies on the record's back, turning and
  shrinking with it. Taken as the way home starts, or by `holdPage()` just before Back (✕, Esc, click on the 2D view).
- **Taking an album out, Spotify's page shows on the back of the turning record** as soon as Spotify draws it
  (`showPageOnBack`), refreshed as it fills in; landed, the real page is there at once (`nib-flip-handover`) and the
  record fades off it.
- **Right-click on playlists in the 2D view** (owner's Spotify 1.3.13, Spicetify 2.46.7). Root cause: the search for
  Spotify's item-menu dispatcher (`findItemMenu`, accueil-core) read an export as code without a guard, threw
  ("Function.prototype.toString requires that 'this' be a Function") and gave up; albums still had Spicetify's
  AlbumMenu, playlists only Spicetify's PlaylistMenu, which is the add-to-playlist button. All reads now go through
  `srcOf`. Menus are chosen as they open (`ItemMenu`), looked for again if missing, and guarded (`MenuGuard`).
  `findTypeMenu("playlist")` (menu-shaped components) is a fallback only. **Option-right-click on a cover copies a
  report** (`menuReport`) for when a Spotify update breaks menus again: paste-able, no personal data.

Seen working by the owner: playlists' right-click. Not yet confirmed by them: the scroll fix, the page on the record
both ways, the sleeve's play bar and column header.

## Next

1. Owner's confirmation of the sleeve's top bar (play button, name) and the column header, scrolled a little down a
   playlist; fix from their screenshot.
2. #11, the record pressing. 3. #7, locks.
