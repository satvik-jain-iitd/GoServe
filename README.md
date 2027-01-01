# GoServe locked design: the approved drawings

This branch holds the drawings the owner approved on the review board, as they were on 24 Dec 2026. It shares no history with the app branches and holds no app code.

| Folder | What |
|---|---|
| `drawings/<board>/<name>.png` | The approved pictures, 2x (412 x 915 Day and Night, 360 x 640). 1,539 pictures in 58 folders |
| `drawings/<board>/<name>.json` | The measurement taken from each picture's page |
| `scripts/draw/` | The files that drew them (`*.spec.ts`) and their helpers |
| `scripts/refs/` | The files that turned the pictures into the gate's references |
| `fonts/` | The font files and their CSS, as the app had them |
| `docs/` | How the drawings were made, what depends on what, and the open typography question |
| `MANIFEST.sha256` | sha256 of every file here |

How they connect to the app: the gate on branch `build/locked-design` (`app/tests/e2e/locked/refs/*.json`) was made from these pictures in commit `c8bb1ec8`. A reference names its picture in its `from` field, for example `aia/ai__a-place-d` is `drawings/aia/ai__a-place-d.png`.

The app the drawings were painted on: commit `4cf87c4faf71bf1afae106c19cc9df886e367d9b`.

Not here: tomorrow's shopping (CR-0191), drawn a day later; older versions and working pictures of the review. Those are in the owner's private backup.

Rule: nothing on this branch is changed. A new approved design gets a new dated branch.

## Changes after 24 Dec

The owner changed some screens on 1 and 2 Jan 2027 (CR-0192 to CR-0197). They are in `changes/2027-01-01/`, on branch `design/changes-2027-01-01`. Read its README first.
