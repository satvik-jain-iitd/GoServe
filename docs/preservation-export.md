# GoServe locked design: preservation export (GS-DESIGN-001)

Made 29 Dec 2026 from the cloud workspace. Read-only: no original file was changed, moved or regenerated. No commit, no push.
Every file in the archives keeps its original absolute path under `original/`, so `original/home/claude/work/review/aia.spec.ts` was `/home/claude/work/review/aia.spec.ts`.

## What is in the archives

| Archive | Holds | Why |
|---|---|---|
| `goserve-design-refs-raw-NN.zip` | `/home/claude/work/build/ref/raw/`: 1,539 PNG pictures and 1,482 measurement JSON files, 58 folders | The approved drawings. The references in the repo were made from these |
| `goserve-design-core-01.zip` | drawing scripts, reference scripts, CSS, fonts, test helpers, board copies and records (text files), the repo's `locked/` folder, this `docs/` folder | Everything needed to read or re-run the drawings |
| `goserve-design-review-media-NN.zip` | every picture and video under `/home/claude/work/review/` | The review's own outputs: first versions, variants, superseded and intermediate pictures |
| `MANIFEST.tsv` | sha256, size, archive and path of every exported file | Check any file |
| `ARCHIVES.sha256` | sha256 and size of every archive | Check a download |
| `NOT-EXPORTED.tsv` | files left out on purpose, with sha256 and size | Nothing is hidden |

Each archive also carries its own `PART-MANIFEST.sha256`.

Left out on purpose: `node_modules`, `__pycache__`, `.pyc`, `test-results`, and derived number arrays (`.npy`, `.pkl`, about 1.2 GB, made from animation frames, not designs). They are listed in `NOT-EXPORTED.tsv`.

## Reconciling 1,539, 877 and 305

| Number | What it counts |
|---|---|
| 1,539 | PNG pictures in `ref/raw`: every picture the drawing files produce when run again, unchanged, on 24 Dec |
| 1,482 | of those have a measurement JSON beside them; 57 pictures have none (crops and strips taken by a script without a page measurement) |
| 596 | names of pictures on the review board at that time (`build/match.json`); 581 were matched to a raw picture, 15 were not (animation frames, strips, crops) |
| 877 | reference drawings in the repo (`refs/*.json`) |
| 852 | distinct raw pictures those references were made from (219 MB) |
| 273 | of the 877 are the same moment in Night or on the short phone, measured but not shown on the board; they are marked "(not on the board)" in the file |
| 23 | of the 877 have no source name: tomorrow's shopping (`ai-k.2.json`), drawn on 25 Dec after the lock (CR-0191) |
| 687 | raw pictures no reference uses: variants, steps and crops of the same screens |
| 305 | picture files in the review board today (18 folders). The board is the owner's view and was reorganised after 24 Dec; it is not the source of the references |

Approved drawing = one of the 877 references. Variant = the 273. Unused or intermediate = the 687. Superseded = older versions under `/home/claude/work/review/` (for example `bk24/`, `canvas-before-23b/`, `retired-*`, `rr/upNN/`). Duplicates are kept; `MANIFEST.tsv` shows them by equal sha256.

Not established: a picture-by-picture match between today's 305 board pictures and the raw pictures. The board stores re-encoded copies, so file hashes do not match.

## Source revisions

- App the drawings were painted on: repo `satvik-jain-iitd/GoServe`, commit `4cf87c4faf71bf1afae106c19cc9df886e367d9b` (20 Dec 2026), branch `release/review-screens-001-010`, checked out at `/home/claude/goserve`. The commit is on GitHub.
- Uncommitted there: no tracked change. Untracked: `app/tsconfig.tsbuildinfo` (build cache) and `docs/research/` (research notes, not design). Neither is a design source; neither is exported.
- The gate and references: branch `build/locked-design`, head `22ecc0a01aa1cb40482b29cc4792534d783c94e1`; references created in `c8bb1ec8affc7118c316c58a4989e95e01e2ce31`; shopping added in `e3c39655`.

## What the scripts depend on

- `/home/claude/goserve/app`: the app at `4cf87c4f`, built (`npm ci && npm run build`), served by `npx vite preview` on ports 4180 and 4181. Its test helpers are imported: `tests/e2e/helpers`, `signin-steps`, `screensSteps`.
- `/home/claude/work/app-asis/tests/e2e`: an older copy of the same helpers, imported by 28 lines (exported in core).
- `/home/claude/src_zip/GoServe-main`: one import; this is the Project file `GoServe-main.zip`.
- Inside the review folder: `kx.ts`, `newlook.ts`, `storylib.ts`, `payparts.ts`, `nightb.ts`, `kit.ts`, `nk.ts`, `zcss.ts` and pictures in `m013`, `rr`, `pay2`, `nw`, `zt`, `w002`, `s00N` (all exported).
- Network: none. `img.test`, `tiles.test`, `test.supabase.co`, `push.example`, `bag.test` are answered by the scripts themselves.
- Playwright 1.64.0 from the app's own `node_modules`; Chrome through `channel: "chrome"`.

## Rendering environment

| Item | Value |
|---|---|
| System | Ubuntu 24.04.5 LTS, kernel 6.18, two cores |
| Browser | Google Chrome for Testing 158.0.8127.107 at `/usr/bin/google-chrome` |
| Playwright | 1.64.0, Node 22.23.5 |
| Page | deviceScaleFactor 2, service workers blocked; 412 x 915 Day and Night, 360 x 640 |
| Python | 3.13.18 (for `mkrefs.py`, `match.py`) |

## Fonts

| File | sha256 (first 16) | Identity | Licence |
|---|---|---|---|
| `/root/.fonts/AnekLatin.ttf` | `ecc773fc2bebc5db` | Anek Latin, Version 1.003, one axis (weight 100 to 800), 295 glyphs | SIL Open Font License (the file's own licence link: scripts.sil.org/OFL) |
| `app/public/fonts/anek-latin-latin-0.woff2` | `92122f9be7cec14a` | PostScript name `AnekLatinMedium-Regular`, Version 1.003, same axis, 295 glyphs | same |
| `/root/.fonts/Bricolage.ttf`, `bricolage-grotesque-latin-1.woff2` | see manifest | Bricolage Grotesque | licence not read from the file today; to confirm |
| `dm-mono-latin-2/3.woff2`, `caveat-600-latin.woff2` | see manifest | DM Mono, Caveat | licence not read from the file today; to confirm |

The system TTF and the bundled WOFF2 of Anek Latin give the same letter widths (checked for "Rent for a month": 110.9 px at weight 600, 15 px, in both).

## Reproduction commands (not run today)

```
cd /home/claude/goserve && git checkout 4cf87c4faf71bf1afae106c19cc9df886e367d9b
cd app && npm ci && npm run build
sh /home/claude/work/build/ref.sh aia          # one drawing file: pictures and measurements into build/ref/raw/aia
sh /home/claude/work/build/allref.sh           # every drawing file
python3 /home/claude/work/build/mkrefs.py      # WRITES refs/ in the repo worktree: do not run without the owner's word
```

`ref.sh` and `allref.sh` write into `build/ref/raw`. To compare without touching the originals, copy the scripts and point `RAW` in `ref.config.ts` at a new folder first.

## Coverage and missing screens

- Kitchen, tomorrow's shopping (CR-0191): drawn 25 Dec, approved by the owner on trust, 23 references in `refs/ai-k.2.json`, commit `e3c39655`, pushed. Its pictures are under `/home/claude/work/review/` and are not in `ref/raw` (they were measured the day after the raw run).
- Admin, "We fixed it" (CR-0172): no drawing exists and nothing is built. The build record says so.
- Drawings held out of the gate with a written reason (`app/tests/unit/locked-covered.test.ts`): native phone drawings `ph-a-`, `ph-i-`, and `ai-r-door`, `ai-r-far`, `ai-c-open`, `ai-r-notice`.
- Drawn but not built as their own parts (from the build record): bubble 018, live cards 001 and 002, trip card 017, line 014.
- Not checked today: a full walk of the board's 33 pages against the 877 references.

## Permanent storage: recommendation (nothing created)

Sizes: core about 20 MB; approved raw set 407 MB (the 852 used pictures are 219 MB); review media about 1.5 GB.

| Asset | Where | Reason |
|---|---|---|
| Scripts, CSS, measurement JSON, manifests, records | normal Git in a private repo such as the proposed `satvik-jain-iitd/goserve-design-locked` | text, small, needs history |
| The 1,539 raw pictures (407 MB) | the same repo, normal Git, one commit, never rewritten | every file is far under GitHub's 100 MB file limit and the set never changes; no LFS needed |
| Review media (1.5 GB) | the zip parts as release assets on a tag of the same repo (for example `locked-2026-12-24`), with `ARCHIVES.sha256` in Git | keeps the repo small; release assets cost nothing; each part is under 2 GB |
| Second copy | the owner's Google Drive, same zip parts | one copy in one place is not a backup |

To confirm before use: GitHub's current limits and the free space in the owner's Drive. Neither was checked today (no tool here reads the Drive quota).
Before any upload: a pass for personal data. The review folder holds pictures of other apps and phone screenshots; the owner's rule is that numbers, addresses and faces never go into a repo.
The existing public `GoServe` repo should hold only the measurements and a pointer (repo, tag, manifest hash) to the design repo.
