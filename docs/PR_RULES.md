# PR rules (GoServe)

The full rules are ShipQuick's: `knowledge/shipquick_latest/docs/PR_RULES.md`, sections 1 to 17.
This file adds only what GoServe does in its own way. When the two differ, this file says so.

## Light CI and the train (story #1891, owner, 1 Dec 2026)

A train is a branch `train/<date>`, cut from `dev`. Each story is its own small PR into the train. The train has one PR into `dev` at the end. That PR has a `Closes #N` line for every story on it.

What runs where (`.github/workflows/ci.yml`):

| PR base | Runs | Skips |
|---|---|---|
| `train/*` (a layer) | Site, App (typecheck, unit), Guard, DB, shipquick-checks, gate | E2E shards, Regression, Boards, and two App steps (Bill with offers off, Screens) |
| `dev` or `main` | everything | nothing |

- The check stays named `gate` on a layer. A skipped E2E shard counts as passed only when the base is `train/*`. Any other skip, or any failure, fails the gate.
- This differs from ShipQuick section 17, which names the light check `gate-light`. GoServe keeps the name `gate` because the owner asked for the gate to stay a required, passing check on a layer.
- The train's own PR into `dev` is the full gate. Its Screens, Render and `Screen changed:` lines go on that PR.
- The steps of a train follow ShipQuick section 17: the coder cuts the train, each layer gets a light run and a review, the train PR into `dev` runs in full, then the reviewer and the owner.

**Risk.** An E2E or screen break shows only on the train's PR into `dev`. A layer cannot show it. So layers stay small: one story each, and a change to a screen is checked in a browser before its layer is sent.

## No cap on pushes (issue #1975, owner, 6 Dec 2026)

A feature PR may get as many pushes as it needs. A push is cheap and can be undone; the lock is the merge (review, green CI, then the merge). Cost: a few more CI minutes. Before this, the owner gave a count of pushes per PR (two on #1973), and each extra push cost him a step.
