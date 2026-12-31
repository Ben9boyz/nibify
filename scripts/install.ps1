# Nibify installer (Windows, PowerShell 5). Builds the repo, copies the theme, extensions and custom
# apps into Spicetify, sets its config, and applies. Safe to re-run: re-run it after a Spotify update.
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
# Run as your normal user, not as administrator.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Step($text) { Write-Host "-> $text" -ForegroundColor Cyan }

# Spotify from spotify.com (the Microsoft Store version can't be patched).
$spotifyExe = Join-Path $env:APPDATA 'Spotify\Spotify.exe'
if (-not (Test-Path $spotifyExe)) {
  throw 'Spotify not found in %APPDATA%\Spotify. Install it from spotify.com (not the Microsoft Store), open it once, then re-run.'
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js not found. Install it with: winget install OpenJS.NodeJS.LTS   then open a new PowerShell and re-run.'
}

# Spicetify, from its official installer, if missing. Answer N when it offers the Marketplace.
if (-not (Get-Command spicetify -ErrorAction SilentlyContinue)) {
  Step 'Installing Spicetify'
  Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/spicetify/cli/main/install.ps1' | Invoke-Expression
  $env:Path += ";$env:LOCALAPPDATA\spicetify"
}

Step 'Building Nibify'
# npm writes warnings to stderr, which 'Stop' would treat as fatal; check exit codes instead.
$ErrorActionPreference = 'Continue'
npm ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed (see above).' }
npm run build
if ($LASTEXITCODE -ne 0) { throw 'npm run build failed (see above).' }
$ErrorActionPreference = 'Stop'

Step 'Copying into Spicetify'
spicetify config | Out-Null   # creates the config on first run
$cfg = Split-Path (spicetify -c)
foreach ($dir in 'Themes\Nibify', 'CustomApps\accueil', 'CustomApps\lecture', 'CustomApps\cd-shelf') {
  $target = Join-Path $cfg $dir
  if (Test-Path $target) { Remove-Item -Recurse -Force $target }
}
foreach ($dir in 'Themes', 'Extensions', 'CustomApps') {
  New-Item -ItemType Directory -Force (Join-Path $cfg $dir) | Out-Null
  Copy-Item -Recurse -Force (Join-Path $root "dist\$dir\*") (Join-Path $cfg $dir)
}

Step 'Setting the config'
spicetify config current_theme Nibify color_scheme Base replace_colors 0 inject_theme_js 0 inject_css 1 | Out-Null
$apps = (spicetify config custom_apps) -join ' '
# compact's own full screen (lecture) is gone: Nibify's full-screen player replaced it (#10). Taken out of older installs.
spicetify config custom_apps lecture- extensions lecture-core.js- | Out-Null
$old = Join-Path $cfg 'Extensions\lecture-core.js'
if (Test-Path $old) { Remove-Item -Force $old }
foreach ($app in 'accueil', 'cd-shelf') {
  if ($apps -notmatch "(^|\s|\|)$([regex]::Escape($app))(\s|\||$)") { spicetify config custom_apps $app | Out-Null }
}
$exts = (spicetify config extensions) -join ' '
foreach ($ext in 'nibify.js', 'accueil-core.js') {
  if ($exts -notmatch [regex]::Escape($ext)) { spicetify config extensions $ext | Out-Null }
}

# spicetify-compact's xpui patch: library rows 64 -> 48 px. Added once and tagged, so uninstall removes only ours.
$ini = Join-Path $cfg 'config-xpui.ini'
$text = [IO.File]::ReadAllText($ini)
if ($text -notmatch 'xpui-routes-your-library-x\.js_find_0') {
  $patch = @(
    '[Patch]',
    '; nibify: the two lines below (spicetify-compact row patch); uninstall removes them',
    'xpui-routes-your-library-x.js_find_0 = (LIST_DEFAULT\|\|\w+)\?64:32',
    'xpui-routes-your-library-x.js_repl_0 = ${1}?48:32'
  ) -join "`r`n"
  if ($text -match '\[Patch\]\r?\n') {
    $re = [regex]'\[Patch\]\r?\n'
    $text = $re.Replace($text, [Text.RegularExpressions.MatchEvaluator]{ param($m) $patch + "`r`n" }, 1)
  } else {
    $text = $text.TrimEnd() + "`r`n`r`n" + $patch + "`r`n"
  }
  [IO.File]::WriteAllText($ini, $text)
}

# Back up Spotify, then apply. 'backup' refuses a second backup of the same Spotify version
# (a re-install or an update of Nibify): then applying is enough. After a Spotify update the
# version differs, so this backs up the new Spotify first.
Step 'Making "Update nibify" work'
# Spotify's button opens nibify:update; Windows answers it with update.ps1, for this user only. Nothing from the link is
# passed on to it: whoever opens one gets the same update.
$link = 'HKCU:\Software\Classes\nibify'
New-Item -Force "$link\shell\open\command" | Out-Null
Set-ItemProperty $link '(default)' 'URL:Nibify update'
Set-ItemProperty $link 'URL Protocol' ''
Set-ItemProperty "$link\shell\open\command" '(default)' ('"{0}\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "{1}"' -f $env:SystemRoot, (Join-Path $PSScriptRoot 'update.ps1'))

Step 'Applying'
if ($env:NIBIFY_UPDATE) { Get-Process Spotify -ErrorAction SilentlyContinue | Stop-Process -Force }
$text = [IO.File]::ReadAllText($ini)
$backupVersion = if ($text -match '(?ms)^\[Backup\][^\[]*?^version\s*=\s*(\S+)') { $Matches[1] } else { '' }
$spotifyVersion = (Get-Item $spotifyExe).VersionInfo.ProductVersion
$ErrorActionPreference = 'Continue'
if ($backupVersion -and $spotifyVersion -and $backupVersion.StartsWith($spotifyVersion)) {
  spicetify apply
} else {
  "y`ny`ny" | spicetify backup apply
  # A backup of the old Spotify can block the new one: Spicetify's fix is restore, backup, apply.
  if ($LASTEXITCODE -ne 0) {
    Write-Host '-> Backup refused; trying restore, backup, apply' -ForegroundColor Yellow
    "y`ny`ny" | spicetify restore backup apply
  }
}
if ($LASTEXITCODE -ne 0) { throw 'spicetify could not apply (see above). Close Spotify and re-run.' }

Write-Host 'Nibify is in the room. Home opens the 2D view; the 3D shelf is at /cd-shelf.' -ForegroundColor Green
