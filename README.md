# Nibify on Spicetify

Nibify turns the Spotify desktop app into nibify: a theme, a sidebar extension, a 2D view (a changed
copy of [spicetify-compact](https://github.com/Simon-Gaspar/spicetify-compact)) and a 3D view
([spotify-reimagined](https://github.com/WhiteRafalicu/spotify-reimagined), MIT). It's built for one
listener. The spec is issue #1.

All commands below are for **Windows PowerShell 5**, one per line. Run them as your normal user, not
as administrator. Close Spotify first.

## Before the first install

You need Spotify from spotify.com (not the Microsoft Store), opened once; Node.js; and git.

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
```

Open a new PowerShell afterwards so it finds them. The installer installs Spicetify itself if it's
missing. If Spicetify asks about the Marketplace, answer **N**.

## Install

```powershell
git clone https://github.com/Ben9boyz/nibify $HOME\nibify
cd $HOME\nibify
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

When it finishes, open Spotify. Home opens the 2D view (`/accueil`), and the 3D shelf is at `/cd-shelf`.

## Update Nibify

Nibify fetches a newer version by itself. Press **Update to …** in Spotify's top bar to have it at once, or it's there the next time Spotify starts. (A version is there once its built files are in `release/`: `node build.mjs --release`, committed as `Built <commit>`.)

Its version is in `VERSION`: a small change is .01 more (1.0, 1.01), a bunch of features the next tenth (1.1).

The 3D shelf and Spicetify's settings are only changed by the installer:

```powershell
cd $HOME\nibify
git pull
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

## After a Spotify update

Spotify updates undo Spicetify. Re-run the installer once: it backs up the new Spotify and re-applies.

```powershell
cd $HOME\nibify
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

## Cloud sync (optional)

Settings → Cloud sync: log in with a niben.no account, and your plays, pins, Listen later, settings and own themes are kept
there too, the same on every computer you log in on. Your password isn't kept, only a key for that computer; take it back
there or on niben.no (Admin → Konto). Without it, and offline, nibify works the same.

## Uninstall

This takes Nibify out of Spicetify and restores stock Spotify. Spicetify stays installed.

```powershell
cd $HOME\nibify
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\uninstall.ps1
```

## On a Mac

The same, in Terminal (zsh), one line at a time. Spotify from spotify.com in /Applications, opened once,
then quit (⌘Q). Homebrew first if you don't have it: https://brew.sh

```sh
brew install node gh
gh auth login
gh repo clone Ben9boyz/nibify ~/nibify
cd ~/nibify
bash scripts/install.sh
```

Update: the same button, or `cd ~/nibify`, `git pull`, `bash scripts/install.sh`. After a Spotify update: `bash scripts/install.sh`.
Uninstall: `bash scripts/uninstall.sh`. If Spicetify says it can't write to Spotify.app, run
`sudo chmod a+wr /Applications/Spotify.app` and `sudo chmod a+wr -R /Applications/Spotify.app/Contents/Resources/Apps`
(Spicetify's own advice), then the installer again.

## Develop

```powershell
npm ci
npm test
npm run typecheck
npm run build
```

`npm run build` writes `dist/`, laid out like Spicetify's own folders (`Themes`, `Extensions`,
`CustomApps`). The installer copies it in.

### Layout

- `src/spotify/adapter.ts`: the seam to Spotify. Only `src/spotify/spicetify.ts` may touch `Spicetify.*`;
  tests use the in-memory fake in `src/spotify/fake.ts`.
- `src/extension.ts`: the Nibify extension (Svelte 5, bundled by Vite).
- `src/home.ts`: Nibify owns Spotify's Home (for now, always 2D).
- `src/theme/nibify.css`: Nibify's theme rules, appended to compact's.
- `vendor/spicetify-compact`, `vendor/spotify-reimagined`: the upstreams. Each has `SOURCE.md` (the commit it
  came from and its licence) and `NIBIFY-CHANGES.md` (every change Nibify made to it).
