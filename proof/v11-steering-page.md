# Proof: /steering opens on Version 1.1 (owner, 17 Dec 2026)

- `npm run test:v11-steering`: 3 of 3 pass (normalise, filters incl. glossary and "one approval from done", links).
- `npx tsc --noEmit -p .` clean; eslint clean on the changed files.
- Local `next dev` against a mock Gov Hub answering `/api/doc/steering/v11/` with sample data (6 items: front matter,
  DP1 text/MTP/2 glossary terms, DP4). Screenshots: `proof/v11-steering-page/v11.png` (default view),
  `v11-glossary.png` (`?show=glossary`), `v10.png` (`?version=1.0`, the unchanged V1.0 record).
- Not yet proven against staging Gov Hub: needs Bridgit-DAO/interface-gov-hub's `/api/doc/steering/v11/` deployed there.
