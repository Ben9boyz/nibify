# Updates Nibify: the newest from GitHub, then the installer. "Update nibify" in Spotify's top bar opens this
# (install.ps1 makes it the answer to nibify: links); it can be run by hand too:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\update.ps1
$root = Split-Path -Parent $PSScriptRoot
try {
  Set-Location $root
  $Host.UI.RawUI.WindowTitle = 'Updating Nibify'
  $env:Path += ";$env:LOCALAPPDATA\spicetify"
  Write-Host '-> Getting the newest Nibify' -ForegroundColor Cyan
  git pull --ff-only
  if ($LASTEXITCODE -ne 0) { throw 'git pull failed (see above).' }
  # (the installer closes Spotify itself, once everything is built)
  $env:NIBIFY_UPDATE = '1'
  & (Join-Path $PSScriptRoot 'install.ps1')
  Start-Sleep -Seconds 2
  if (-not (Get-Process Spotify -ErrorAction SilentlyContinue)) { Start-Process (Join-Path $env:APPDATA 'Spotify\Spotify.exe') }
  Start-Sleep -Seconds 3
} catch {
  Write-Host "Nibify wasn't updated: $_" -ForegroundColor Red
  Read-Host 'Press Enter to close'
  exit 1
}
