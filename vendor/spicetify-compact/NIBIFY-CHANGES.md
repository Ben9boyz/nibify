# Nibify's changes to spicetify-compact

Each change is marked `nibify:` in the code.

| Ticket | File | Change |
| --- | --- | --- |
| #2 | `spicetify/Extensions/accueil-core.js` | Removed the Home → `/accueil` redirect. Nibify's extension routes Home now (`src/home.ts`), so the 2D and 3D redirects no longer race. The `acc-app` body class and the sidebar setting are kept. |
| #8 | `spicetify/CustomApps/accueil/index.js` | `Card` carries its album's uri (`data-uri`) so Nibify can tilt it and mark the playing one. It can now be reached with Tab and opened with Enter or Space. The look is Nibify's (`src/theme/nibify.css`). |
| #9 | (none) | The album drop-down needs no change to compact. Nibify catches clicks on album cards before compact does and adds its drop-down at the end of the grid (`src/twod/drop.ts`). Playlist cards, ▶ and Ctrl/Shift-clicks behave as before. |
| tiles | `spicetify/CustomApps/accueil/index.js` | `Tile` (the My playlists tab's covers) gets the same as `Card` (#8): `data-uri`, `tabIndex`, and Enter/Space. Nibify's drop-down, tilt and playing mark then reach playlists too. |
| settings | (none) | compact's ⚙ is hidden by Nibify's theme (`.acc-subnav-end > .acc-icon-btn:last-child`). Its settings are in Nibify's one ⚙ (`src/lib/views.ts`), written to `accueil:settings` in Spotify's storage with the `accueil:settings` event, as its own panel does; "Everything else" clicks the hidden button. The library sidebar setting is left out (Nibify always hides the library). |
| menus | `spicetify/Extensions/accueil-core.js` | `findItemMenu` recognises Spotify's item-menu dispatcher in more shapes (`isItemMenu`): newer builds no longer matched the first form, so playlists got no right-click menu (albums and songs had Spicetify's fallbacks). |
| menus | `spicetify/CustomApps/accueil/index.js` | `withMenu` falls back to Spicetify's `PlaylistMenu` for a playlist when the dispatcher isn't found. `NibifyMenuHost` (in `AccueilApp`) answers the window event `nibify:menu` { uri, x, y } by right-clicking a 1px spot wrapped like a card, so Nibify's drop-down rows get Spotify's own menus (`src/lib/menu.ts`). |
| #10 | `spicetify/CustomApps/lecture/`, `spicetify/Extensions/lecture-core.js` | Removed: compact's own full-screen view and the extension that turned Spotify's full-screen buttons to it. Nibify's full-screen player replaces both (`src/parts/FullScreen.svelte`; the adapter's `onFullScreenButton` catches Spotify's buttons). Its top-bar rule in `Themes/Compact/user.css` (hiding the "Lecture" nav entry) went with it, and `install.ps1` no longer sets them. Nibify's install takes them out of older installs. |
