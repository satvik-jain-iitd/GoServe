# The gate of the locked design

Every approved drawing (owner, 24 Dec 2026) was drawn by a script on a real page of the app and measured there: words line by line, boxes, photos, icons and buttons, in CSS px.
The measurements stand in `refs/`, by the name of the picture on the board (`-d` Day, `-n` Night, `-s` or `-360` a 360 × 640 phone). No picture is kept in the repo.

- `measure.page.js` measures a page. `locked.ts` compares the app with a drawing: 4 px for place and size, the same words, type size, weight, colour, ground, edge and corner,
  no button missing and none extra. It writes every difference in words.
- A spec brings the app to the drawing's moment with the shared test data and calls `locked(page, "<name>")`. A difference the owner knows of stands at the call in `known`, with its reason.
- Run it: `npx playwright test -c playwright.locked.config.ts`. With `LOCKED_DIR=/tmp/x` the app's picture, its measurements and the list of differences are kept for the eye.
- A drawing changes only when the owner approves a new one. A reference is never edited to make the app pass.
- `rules/` holds the same design in words, one rule after the other, for people and for the native apps. The drawing goes first where the two seem to disagree.
