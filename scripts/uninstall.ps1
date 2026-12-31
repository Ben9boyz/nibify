# Nibify uninstaller (Windows, PowerShell 5): brings Spotify back to stock.
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\uninstall.ps1
$ErrorActionPreference = 'Stop'

if (-not (Get-Command spicetify -ErrorAction SilentlyContinue)) {
  Write-Host 'Spicetify is not installed, so Spotify is already stock.' -ForegroundColor Green
  return
}
$cfg = Split-Path (spicetify -c)

Write-Host '-> Taking Nibify out of the Spicetify config' -ForegroundColor Cyan
spicetify config extensions nibify.js- extensions accueil-core.js- extensions lecture-core.js- | Out-Null
spicetify config custom_apps accueil- custom_apps lecture- custom_apps cd-shelf- | Out-Null
# An empty theme name: PowerShell 5 drops a bare '' argument, so it needs '""'; 7.3+ passes '' as is.
$empty = if ($PSVersionTable.PSVersion -ge [version]'7.3') { '' } else { '""' }
spicetify config current_theme $empty | Out-Null

# Drop the xpui patch lines the installer added: only when its '; nibify:' tag is there, so a patch
# that was in place before Nibify stays. The [Patch] section itself stays.
$ini = Join-Path $cfg 'config-xpui.ini'
if ((Test-Path $ini) -and ((Get-Content $ini) -match '^; nibify:')) {
  $lines = [IO.File]::ReadAllLines($ini) | Where-Object { $_ -notmatch '^(; nibify:|xpui-routes-your-library-x\.js_(find|repl)_0\s*=)' }
  [IO.File]::WriteAllLines($ini, $lines)
}

Write-Host '-> Removing the copied files' -ForegroundColor Cyan
foreach ($item in 'Themes\Nibify', 'CustomApps\accueil', 'CustomApps\lecture', 'CustomApps\cd-shelf', 'Extensions\nibify.js', 'Extensions\accueil-core.js', 'Extensions\lecture-core.js') {
  $target = Join-Path $cfg $item
  if (Test-Path $target) { Remove-Item -Recurse -Force $target }
}

if (Test-Path 'HKCU:\Software\Classes\nibify') { Remove-Item -Recurse -Force 'HKCU:\Software\Classes\nibify' }

Write-Host '-> Restoring Spotify' -ForegroundColor Cyan
$ErrorActionPreference = 'Continue'
spicetify restore
if ($LASTEXITCODE -ne 0) { throw 'spicetify restore failed (see above). Close Spotify and re-run.' }
Write-Host 'Spotify is back to normal. Spicetify itself is still installed; remove it with its own uninstaller if you like.' -ForegroundColor Green
