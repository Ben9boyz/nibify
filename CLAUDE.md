## Agent skills

### Issue tracker

GitHub Issues on Ben9boyz/nibify, used through `gh api` (REST). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## The project

Nibify is a Spicetify theme plus extensions that turns the Spotify desktop app into nibify (spec: issue #1, tickets #2–#11). The owner is the only user. It carries a modified copy of spicetify-compact, shared with its author's permission (see `vendor/spicetify-compact/SOURCE.md`).

- The old Electron app lives in `Ben9boyz/nibify-old`. Port its Svelte parts and pure logic from there instead of rewriting: the Vinyl part, the lock rules, the ground/colour logic, the by-disc grouping, the Now playing turntable, and their unit tests.
- Only the **Spotify adapter** may touch `Spicetify.*`. Tests use its in-memory fake.
- Nothing automated can run real Spotify. Every ticket ends with a short manual check list the owner runs on Windows (PowerShell 5: give commands one per line, never `&&`).
- spotify-reimagined (3D) stays as untouched as possible. List every change to it in the PR.
- niben.no is optional: logged in (Settings → Cloud sync) the listening log, pins and settings are kept there too (`src/lib/niben.svelte.ts`; its other end is `public/_nibify.inc.php` in the private niben repo). Logged out, nothing may ask it for anything.
- Colours: use the room tokens only (see #6). Covers and records keep fixed colours.
