# Nibify's changes to spotify-reimagined

The 3D view stays as untouched as possible. Each change is marked `nibify:` in the code and listed here.

| Ticket | File | Change |
| --- | --- | --- |
| #2 | `src/extension.js` | Removed the Home → `/cd-shelf` redirect. Nibify's extension routes Home now (`src/home.ts`). Side effect: the shelf's "Spotify home" and "classic" buttons push `/`, which Nibify sends to the current view instead of Spotify's own Home. |
| #2 | build | Built by Nibify's root `build.mjs` with the upstream esbuild options, models embedded from `assets/`. |
| #5 | `src/extension.js` | Removed the player bar's spinning disc: the `cds-disc` and `cds-playing` body classes and their play/pause listeners, and the click on the disc that opened its jewel case on the shelf. Nibify hides the player bar, and its sidebar shows the record. |
| #5 | `src/extension.css` | Removed the disc's styles (`body.cds-disc …`, `@keyframes cds-spin`). |
| #5 | `src/app.jsx` | Removed the settings toggle for the disc, which no longer does anything. The `discCover` setting itself stays and is ignored. |
| settings | (none) | The shelf's settings chip is hidden by Nibify's theme (`.cds-head .cds-chip[aria-expanded]:not([aria-haspopup])`). Its settings are in Nibify's one ⚙ (`src/lib/views.ts`), written to `cd-shelf:settings` with the `cd-shelf:settings` event as its own panel does; "Everything else" clicks the hidden chip. |
| #25 | `src/app.jsx` | One `useEffect` that listens for the window event `cd-shelf:quality` (its detail: `auto`, `high`, `medium` or `low`) and sets the shelf's quality from it, so a change in Nibify's ⚙ (3D → Look → Quality) applies live. The value stays in `cd-shelf:quality`, where the shelf's own panel keeps it. |
