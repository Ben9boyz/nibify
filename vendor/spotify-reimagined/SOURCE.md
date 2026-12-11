# spotify-reimagined (vendored)

- Upstream: https://github.com/WhiteRafalicu/spotify-reimagined
- Commit: `ae6528a85a1d381b3e202270dff8ca88b28258ce`
- Licence: MIT (`LICENSE`), by WhiteRafalicu. The 3D models and fonts in `assets/` keep their own
  licences (CC BY 4.0, Apache 2.0, SIL OFL 1.1): see `assets/LICENSES.md`. Keep both files.

Copied as is: `src/`, `LICENSE`, the READMEs, `manifest.json`, the upstream `build.mjs` and
`package.json` (reference only; ours is the root `build.mjs`). `release-assets/` is copied to `assets/`,
which is where the upstream build looks for models to embed. Left out: `tools/`, `docs/`, CI and installers.

Every change Nibify makes is listed in `NIBIFY-CHANGES.md` and marked `nibify:` in the code.
The 3D view stays as untouched as possible.
