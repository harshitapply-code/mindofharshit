# mindofharshit.com

A brain that becomes a map of the Himalayas. Every topic is a village, every quote is a home in it, and the visitor chooses the trail.

- `site/` is the whole website. Serve it with any static server, for example `npx serve site`.
- `site/notes.js` holds every quote, its source and its village. Add one line to add one home.
- `site/world.js` draws the mountains, the villages and the flights between them.
- `tools/bake.mjs` generates the land (`brain.png`, `peaks.png`) and the trails (`place.js`).
- `tools/live.mjs homes|flight|phone` runs the checks. `tools/shot.mjs` takes pictures of any place.
