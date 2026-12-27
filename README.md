# mindofharshit.com

First prototype: a brain seen from above that becomes a mountain range, with a place for every quote.

- `site/` is the whole website. Serve it with any static server, for example `npx serve site`.
- `site/notes.js` holds every quote and its source.
- `tools/bake.mjs` generates the land (`brain.png`, `peaks.png`) and picks the spot for the house.
- `tools/shot.mjs` takes screenshots of the journey.
