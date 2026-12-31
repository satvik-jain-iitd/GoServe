# "Rent for a month": 110.4 px drawn, 119 px in CI. Experiment plan (nothing run yet)

## What is known

| Fact | Source |
|---|---|
| The drawing measured 110.4 px at 15 px, weight 600 | `ref/raw/aia/ai__a-place-d.json`, 24 Dec |
| The drawing script styles the label with `.af label { font-size: 15px; line-height: 20px; font-weight: 600 }` | `/home/claude/work/review/aia.spec.ts` |
| The bundled WOFF2's own PostScript name is `AnekLatinMedium-Regular` | read from the file today |
| CI's CDP report names `AnekLatinMedium-Regular`, custom font, 16 glyphs | Lead's evidence |
| "Rent for a month" has 16 characters | counted |
| Letter-width sums from the font file, system TTF and WOFF2 alike: 15 px gives 108.8 (weight 500), 110.9 (600), 114.3 (800); 16 px gives 116.0 (500), 118.3 (600) | computed today, kerning not included |

## How the CDP evidence fits the 114.3 px ceiling

The CDP name is the name of the font file, which is called "Medium" because weight 500 is its default. It does not say which weight was drawn. So CI did paint the label with the bundled Anek Latin file, all 16 letters. The earlier idea of a fallback font is therefore not supported.
The 114.3 px ceiling holds only at 15 px with no extra spacing. 119 px with this font needs something else to be true. The candidates, none proved:

1. The text is laid out at about 16 px, not 15 (16 px at weight 600 gives 118.3 px before kerning). Possible routes: a different rule winning in the app, a minimum font size, text autosizing on a mobile page, zoom, or a scale on an ancestor.
2. Extra spacing: about 0.5 px per letter (letter-spacing or word-spacing) on a 15 px label.
3. The two numbers were measured differently: the element's box against the text's own range, or rounding to whole pixels.
4. The label in the app is not the same element or text as in the drawing (a wrapper, a hidden mark such as "(optional)").

## The experiment

One page, two subjects, one table. Subject A: the drawing, by running `aia.spec.ts` for this one picture into a new folder (originals untouched). Subject B: the app at `22ecc0a0`, at the same moment (`admin.spec.ts`, "ai-a-place").

Matrix: {Chrome for Testing 158.0.8127.107, Playwright's Chromium for 1.64.0} x {system `AnekLatin.ttf` present, absent} x {this workspace, container `mcr.microsoft.com/playwright:v1.64.0-noble`}.

For the label in each cell record:

| Reading | How |
|---|---|
| Fonts really used | CDP `CSS.getPlatformFontsForNode`: family, PostScript name, custom or not, glyph count |
| Computed style | font-size, font-weight, font-stretch, font-variation-settings, letter-spacing, word-spacing, font-kerning, font-synthesis, text-size-adjust, zoom |
| Whole-text width | `Range.getBoundingClientRect()` over the text node |
| Each letter | a Range per character: 16 widths, and their sum |
| Canvas | `measureText` with the same font string, at 15 px and 16 px, weights 500, 600, 700 |
| Element box | `getBoundingClientRect()` of the label, to compare with the Range |
| Ancestors | every ancestor's transform, zoom, `text-size-adjust`, and the page's `visualViewport.scale` and `devicePixelRatio` |
| Font loading | `document.fonts.check('600 15px "Anek Latin"')` and the list of loaded faces with their weight ranges |
| Rules | CDP `CSS.getMatchedStylesForNode` for the label: which rule sets font-size and weight |

Reading the result:
- Per-letter widths equal in A and B but the totals differ: spacing or a different text.
- Every letter wider by the same ratio (about 1.067): size or scale. The computed-style and ancestor rows say which.
- Canvas at 15 px agrees with A and at 16 px agrees with B: the app lays the label out at 16 px.
- A and B agree in this workspace and differ only in the container: environment; then the font-present/absent and browser columns say which part.
- A and B differ everywhere: the app's label does not follow the drawing, and that is an application finding for the owner, not a reference problem.

Rules for the run: read-only; no reference is rewritten; results go to a new folder; the app and the worktrees are not changed. Nothing here is started until the Product Owner says so.
