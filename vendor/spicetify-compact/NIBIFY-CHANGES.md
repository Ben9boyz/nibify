# Nibify's changes to spicetify-compact

Each change is marked `nibify:` in the code.

| Ticket | File | Change |
| --- | --- | --- |
| #2 | `spicetify/Extensions/accueil-core.js` | Removed the Home → `/accueil` redirect. Nibify's extension routes Home now (`src/home.ts`), so the 2D and 3D redirects no longer race. The `acc-app` body class and the sidebar setting are kept. |
