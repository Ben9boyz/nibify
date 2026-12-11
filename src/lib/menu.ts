// Right-click on Nibify's own rows opens Spotify's own menu for that song, album or playlist. Spotify's menus are
// React and need Spotify's React around them, so the 2D view (compact) hosts them: its NibifyMenuHost answers the
// window event nibify:menu { uri, x, y } (see vendor/spicetify-compact/NIBIFY-CHANGES.md). Where nothing hosts
// them, the right-click is left alone.

/** Opens Spotify's menu for `uri` where `e` happened; false (and `e` untouched) when no menu can be shown. */
export function spotifyMenu(uri: string, e: MouseEvent): boolean {
  if (!uri.startsWith('spotify:') || !document.querySelector('[data-nib-menu-host]')) return false;
  e.preventDefault();
  e.stopPropagation();
  window.dispatchEvent(new CustomEvent('nibify:menu', { detail: { uri, x: e.clientX, y: e.clientY } }));
  return true;
}
