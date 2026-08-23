<!-- Body for one GitHub issue. Generated from docs/ROADMAP.md — keep
     the two in sync. -->

## Issue #1 — instrument `genes`: magic-constant inventories

**What.** Verbatim extraction of the magic constants a bundle carries. The
analysis that produced Bundle-DNA found 25+ of them in one ECharts bundle,
each a named capsule of history: `_sleepAfterStill = 10` (still frames until
the engine sleeps), `maxRepaintRectCount = 5` (Flash Player stopped at 3),
`lagSmoothing = 500/33` (GSAP's hidden-tab guard), `UTF8Scale = 1024` (geo
precision ≈ 108.6 m at the equator), `1.70158`/`2.5949095` (the overshoot
constants — which one a bundle carries identifies its lineage), `CANVAS_ZLEVEL
= 314159` (π×10⁵, a source joke).

**Spec.** `bundle-dna genes --bundle <e.js> [--regex "NAME\s*=\s*(\d+\.?\d*)"]`.
Output a table: constant, value, byte offset. Accept a list of known constants
(a "gene catalog") and report which survive, which moved, and any NEW numeric
literals matching the pattern. The catalog is the test fixture.

**Why it matters.** Constants are the most compact genealogical signature — a
copy preserves the literal even when it rewrites the code around it.
