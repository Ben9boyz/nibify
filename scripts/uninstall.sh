#!/usr/bin/env bash
# Nibify uninstaller for macOS (and Linux): the same as uninstall.ps1, brings Spotify back to stock.
#   bash scripts/uninstall.sh
set -euo pipefail
export PATH="$HOME/.spicetify:$PATH"
command -v spicetify >/dev/null || { echo 'Spicetify is not installed, so Spotify is already stock.'; exit 0; }
cfg=$(dirname "$(spicetify -c)")

echo '-> Taking Nibify out of the Spicetify config'
spicetify config extensions nibify.js- extensions accueil-core.js- extensions lecture-core.js- >/dev/null
spicetify config custom_apps accueil- custom_apps lecture- custom_apps cd-shelf- >/dev/null
spicetify config current_theme '' >/dev/null

# Drop the xpui patch lines the installer added, only when its '; nibify:' tag is there.
ini="$cfg/config-xpui.ini"
if [[ -f "$ini" ]] && grep -q '^; nibify:' "$ini"; then
  grep -Ev '^(; nibify:|xpui-routes-your-library-x\.js_(find|repl)_0[[:space:]]*=)' "$ini" > "$ini.tmp" && mv "$ini.tmp" "$ini"
fi

echo '-> Removing the copied files'
for item in Themes/Nibify CustomApps/accueil CustomApps/lecture CustomApps/cd-shelf Extensions/nibify.js Extensions/accueil-core.js Extensions/lecture-core.js; do
  rm -rf "${cfg:?}/$item"
done

rm -rf "$HOME/Library/Application Support/nibify/Nibify Update.app"

echo '-> Restoring Spotify'
spicetify restore
echo 'Spotify is back to normal. Spicetify itself is still installed.'
