#!/usr/bin/env bash
# Nibify installer for macOS (and Linux): the same as install.ps1. Builds the repo, copies the theme, extensions
# and custom apps into Spicetify, sets its config, and applies. Safe to re-run: re-run it after a Spotify update.
#   bash scripts/install.sh
# Run as your normal user (no sudo). Close Spotify first.
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
step() { printf '\033[36m-> %s\033[0m\n' "$1"; }

if [[ "$(uname)" == Darwin ]]; then
  app=/Applications/Spotify.app
  [[ -d "$app" ]] || { echo "Spotify not found in /Applications. Install it from spotify.com, open it once, then re-run." >&2; exit 1; }
  spotify_version=$(defaults read "$app/Contents/Info.plist" CFBundleShortVersionString 2>/dev/null || true)
else
  spotify_version=''
fi
command -v node >/dev/null || { echo "Node.js not found. Install it with: brew install node   then re-run." >&2; exit 1; }

# Spicetify, from its official installer, if missing. Answer N when it offers the Marketplace.
export PATH="$HOME/.spicetify:$PATH"
if ! command -v spicetify >/dev/null; then
  step 'Installing Spicetify'
  curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
fi

step 'Building Nibify'
npm ci --no-audit --no-fund
npm run build

step 'Copying into Spicetify'
spicetify config >/dev/null   # creates the config on first run
cfg=$(dirname "$(spicetify -c)")
for dir in Themes/Nibify CustomApps/accueil CustomApps/lecture CustomApps/cd-shelf; do rm -rf "${cfg:?}/$dir"; done
for dir in Themes Extensions CustomApps; do
  mkdir -p "$cfg/$dir"
  cp -R "dist/$dir/." "$cfg/$dir/"
done

step 'Setting the config'
spicetify config current_theme Nibify color_scheme Base replace_colors 0 inject_theme_js 0 inject_css 1 >/dev/null
apps=" $(spicetify config custom_apps | tr '\n|' '  ') "
# compact's own full screen (lecture) is gone: Nibify's full-screen player replaced it (#10). Taken out of older installs.
spicetify config custom_apps lecture- extensions lecture-core.js- >/dev/null 2>&1 || true
rm -f "$cfg/Extensions/lecture-core.js"
for a in accueil cd-shelf; do [[ "$apps" == *" $a "* ]] || spicetify config custom_apps "$a" >/dev/null; done
exts=" $(spicetify config extensions | tr '\n|' '  ') "
for e in nibify.js accueil-core.js; do [[ "$exts" == *" $e "* ]] || spicetify config extensions "$e" >/dev/null; done

# spicetify-compact's xpui patch: library rows 64 -> 48 px. Added once and tagged, as install.ps1 does.
node - "$cfg/config-xpui.ini" <<'JS'
const fs = require('fs');
const ini = process.argv[2];
let text = fs.readFileSync(ini, 'utf8');
if (!/xpui-routes-your-library-x\.js_find_0/.test(text)) {
  const patch = [
    '[Patch]',
    '; nibify: the two lines below (spicetify-compact row patch); uninstall removes them',
    'xpui-routes-your-library-x.js_find_0 = (LIST_DEFAULT\\|\\|\\w+)\\?64:32',
    'xpui-routes-your-library-x.js_repl_0 = ${1}?48:32',
  ].join('\n');
  text = /\[Patch\]\r?\n/.test(text) ? text.replace(/\[Patch\]\r?\n/, patch + '\n') : text.trimEnd() + '\n\n' + patch + '\n';
  fs.writeFileSync(ini, text);
}
JS

# Spotify's "Update nibify" button opens nibify:update. A tiny app answers that link by opening update.command in Terminal
# (Terminal is what macOS lets change Spotify.app). Nothing from the link is passed on: whoever opens one gets the same update.
if [[ "$(uname)" == Darwin ]]; then
  step 'Making "Update nibify" work'
  updater="$HOME/Library/Application Support/nibify/Nibify Update.app"
  plist="$updater/Contents/Info.plist"
  command_path=${root//\\/\\\\}/scripts/update.command
  command_path=${command_path//\"/\\\"}
  {
    mkdir -p "$(dirname "$updater")" && rm -rf "$updater" &&
    osacompile -o "$updater" \
      -e 'on beginUpdate()' -e "do shell script \"open -a Terminal \" & quoted form of \"$command_path\"" -e 'end beginUpdate' \
      -e 'on run' -e 'beginUpdate()' -e 'end run' \
      -e 'on open location theLink' -e 'beginUpdate()' -e 'end open location' &&
    plutil -replace CFBundleIdentifier -string no.nibify.update "$plist" &&
    plutil -replace LSUIElement -bool true "$plist" &&
    plutil -replace CFBundleURLTypes -json '[{"CFBundleURLName":"Nibify update","CFBundleURLSchemes":["nibify"]}]' "$plist" &&
    codesign --force --deep --sign - "$updater" &&
    /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$updater"
  } || echo '   It could not be set up. The button copies the command to paste in Terminal instead.'
fi

# macOS: Spotify updates itself over the patched app (back to stock); Spicetify can stop that.
if [[ "$(uname)" == Darwin ]]; then
  step 'Stopping Spotify from updating over Nibify'
  osascript -e 'quit app "Spotify"' >/dev/null 2>&1 || true
  spicetify spotify-updates block || true
fi

# Back up Spotify, then apply. A backup of this same Spotify version already there: applying is enough.
step 'Applying'
backup_version=$(awk '/^\[Backup\]/{b=1;next} /^\[/{b=0} b && /^version/{print $3}' "$cfg/config-xpui.ini")
if [[ -n "$backup_version" && -n "$spotify_version" && "$backup_version" == "$spotify_version"* ]]; then
  spicetify apply
elif ! printf 'y\ny\ny\n' | spicetify backup apply; then
  echo '-> Backup refused; trying restore, backup, apply'
  printf 'y\ny\ny\n' | spicetify restore backup apply
fi

# macOS: Spicetify changes files inside Spotify.app, so Spotify's signature no longer matches and newer macOS calls
# the app "damaged". Clear the download's quarantine mark and sign it again for this Mac (ad hoc), as Spicetify's
# own troubleshooting does.
if [[ "$(uname)" == Darwin ]]; then
  step 'Signing Spotify for this Mac'
  xattr -cr "$app" 2>/dev/null || true
  codesign --force --deep --sign - "$app" 2>/dev/null || sudo codesign --force --deep --sign - "$app"
  # Newer macOS (27) still turns a re-signed download away the first time: it asks for your OK once, in
  # Privacy & Security → Open Anyway. Opening it here makes that button appear; then the settings page opens.
  step 'Asking macOS to let the patched Spotify open'
  open "$app" 2>/dev/null || true
  sleep 3
  open 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension' 2>/dev/null || true
  printf '\033[33m   If Spotify says it is damaged: press Cancel, then in Privacy & Security scroll down to\n'
  printf '   "Spotify" and press Open Anyway, and enter your password. Needed again only after a re-install.\033[0m\n'
fi

printf '\033[32mNibify is in the room. Home opens the 2D view; the 3D shelf is at /cd-shelf.\033[0m\n'
