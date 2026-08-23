# Roadmap — v1.1

The three flagship instruments are v1.0. The three complementary instruments
below are specified here as **open issues** — the descriptions are written to be
filed directly. They were part of the original analysis; this repo ships them
second because shipping six instruments at once dilutes what is essential from
what is complementary.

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

## Issue #2 — instrument `deadbranch`: silenced branches

**What.** Detection of branches that can never execute. The flagship case,
extracted verbatim from ECharts 6.0.0:

```js
elasticOut: function(t){ var e, n = .1;
  return 0===t ? 0 : 1===t ? 1
    : (!n || n < 1 ? (n = 1, e = .1) : e = .4*Math.asin(1/n)/(2*Math.PI),
       n*Math.pow(2, -10*t)*Math.sin((t-e)*(2*Math.PI)/.4) + 1) }
```

`n` is a literal `0.1`, so `n < 1` is always true and the `Math.asin` arm — the
*else* — can never run. The branch is structurally complete and reachable in the
ancestor (GSAP's elastic runs it whenever an amplitude is passed). Dead code
inherited intact is the strongest copy signature: working code could be
convergence; identical dead code can only be a copy.

**It also has a measurable consequence, and that is the pattern to generalise.**
The dead arm is what freezes amplitude and period at `(1, 0.4)`, which is
exactly why ZRender's three `elastic*` come out bit-identical to
`gsap.parseEase("elastic.*(1,0.4)")` at ≤ 3.89e-16 (`identity --calibrated`).
A silenced branch and a frozen parameter are one event seen from two sides, so
`deadbranch` should emit the frozen values it finds as **candidate bridge
parameters for `identity`** — the two instruments close a loop.

**Spec.** `bundle-dna deadbranch --bundle <e.js> [--function <name>]`. Input: a
named function's source (extracted verbatim). Static analysis: find comparisons
against a literal that constrain an initial value to an unreachable range. v1
scope: comparisons of the form `V < L` / `V >= L` where `V` is a `var V = <lit>`
in the same scope and the branch is the sole survivor. Report the branch and the
proof of unreachability. Manual review required for every hit (it is a forensic
pointer, not a linter verdict).

## Issue #3 — instrument `amputations`: historical diffs across git tags

**What.** Organs a library had and lost. The analysis found that the ZRender
4→5 TypeScript rewrite deleted whole organs with **no changelog note**:
`Painter.pathToImage`/`shapeToImage` (the library's own raster cache, including
the stroke/shadow margin formula), `modLayer` panable/zoomable (a free layer
camera), `Shape.Base` hooks, `loadingEffect` overlays, the palette algebra. The
"amputated" state is only visible by reading the old tags.

**Spec.** `bundle-dna amputations --repo <path> --tags 2.1.1,3.7.4,4.3.2
--symbol pathToImage,modLayer`. For each symbol: is it declared in tag N and
absent in tag N+1? Which release note (if any) mentions the removal? Output a
table of amputations with the "first absent" tag. Requires the repo locally
(git tags) — a heavier input than the other instruments.

## Filing

Each issue above is also split out as its own body file under
[`docs/issues/`](issues/) — `gh issue create --body-file docs/issues/genes.md`
and so on. Filing all three with `--body-file docs/ROADMAP.md` would give every
issue the whole roadmap as its body.

The flagship trio (`identity`, `lineage`, `census`) is complete and tested; each
v1.1 instrument becomes real when it has a test fixture that reproduces the
analysis number it was built from.
