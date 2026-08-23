# The method — bundle phylogenetics

A minified bundle is a fossil record. This document states the method that
Bundle-DNA automates, the evidence conventions, and the two worked analyses it
was built from. The method was developed during the **ROOTZ archaeological analysis** (the "ROOTZ" round) of an ECharts 6.0.0 / ZRender / GSAP 3.12.2
application, with AI assistance.

## Why minified bundles preserve a fossil record

Minification renames local variables but must **preserve every identifier that
is part of a public contract** — anything called from outside the module. So a
minified bundle still contains:

- `X.prototype.name = function …` for every public method (a full census surface);
- verbatim literals copied from other libraries (easing tables, magic
  constants, path-command maps);
- **dead branches** — code that is structurally complete but can never execute
  (the silencing usually happened when the author "optimised for JS", freezing
  a parameter that the ancestor exposed).

None of it is visible to a linter. It is visible to byte-level forensics.

## The four steps

1. **Extract verbatim.** Gene tables are extracted by balanced-brace scans and
   regexes, never by transcription — the evidence is the bundle's own bytes.
   (Easing table: scan from the canonical marker `{linear:function…}`. CMD
   table: `Ss={M:1,…}`. Prototype surface: `\.prototype\.NAME=function`.)
2. **Measure identity.** Sample both functions on the same grid (default 1001
   points in `[0,1]`). `max|Δ| < 1e-12` (double-precision machine epsilon)
   means the two functions are the *same code* — copy or common ancestor.
   Divergence is then a **named** event, not noise: a frozen parameter, a
   discarded special case, a copy error. Named divergence is a fingerprint.
3. **Order the ancestry.** The *order* of a command table is a lineage
   signature independent of names. Kendall's τ over the core commands tells
   which family the ordering matches (τ → +1) and which it **inverts**
   (τ → −1). A single structural difference — cubic at code 3 instead of
   quadratic — flips the sign.
4. **Census the surface.** The diff between what a library ships (prototype
   methods) and what its consumer mentions (app + docs corpus) is the measured
   inventory of the invisible. "Mentioned nowhere" is a *haystack to search
   deliberately*, not a defect list.

## Worked analysis 1 — easing identity (ECharts 6.0.0 × GSAP 3.12.2)

Extracted the ECharts easing table verbatim (`{linear:function…}` @ the bundle
byte offset of the analysis) and compared it against GSAP via the bridge map
(`power1.* ↔ quadratic*`, `power2.* ↔ cubic*`, …, the vocabularies differ, the
equations are the same lineage). Result:

```
27 / 28 named pairs bit-identical (max|Δ| < 1e-12)
backInOut vs back.inOut  max|Δ| = 6.62e-2   ← the discarded ×1.525 gene
elasticOut ≡ gsap.elastic.out(1,0.4)  max|Δ| = 2.22e-16
elasticOut vs GSAP default (1,0.3)    max|Δ| = 2.51e-1
```

Three readings, all fingerprints:

1. **27 of 28 are the same code running twice.** Not "similar": identical at
   machine epsilon. This is descent evidence — one copied the other, or both
   copied the same ancestor (the ancestor here is tween.js; a Chinese source
   comment in the ZRender easing file names it). The extracted table is not even
   self-contained: `bounceIn` calls `yn.bounceOut` and `bounceInOut` calls
   `yn.bounceIn` — the table closes over its own variable, and the extractor
   rebinds those functions against the extracted object.
2. **`backInOut` is a gene loss in one lineage.** Penner's InOut variant
   multiplies the overshoot by 1.525 (`1.70158 × 1.525 = 2.5949095`). ZRender
   preserved the exception; GSAP discarded it and uses the generic mirror.
   One lineage kept a gene the other threw away — a *measurable* 6.6e-2.
3. **`elasticOut` matches GSAP only at `(1, 0.4)`.** The ECharts default period
   is frozen at 0.4 (tween.js's "optimisation"); GSAP's default is 0.3. Two
   "identical" elastic animations in one app do not match, and no log warns.

## Worked analysis 2 — CMD lineage (ECharts 6.0.0)

Extracted `Ss={M:1,L:2,C:3,Q:4,A:5,Z:6,R:7}` verbatim and fingerprinted it:

```
Canvas/PostScript    posMatch 7/7  core 5/5  τ = 1.0000
AS3 GraphicsPathCmd  posMatch 2/7  core 4/5  τ = 0.6667
SWF edge records     posMatch 0/7  core 2/5  τ = 1.0000
PostScript-only      posMatch 3/7  core 4/5  τ = 1.0000
P(exact order by chance) = 1/7! = 1.98e-4
```

The reading: code 3 is **cubic** (`C:3`). In SWF the native curve is quadratic
(`CURVE_TO = 3`); AS3 likewise puts its quadratic at 3. Both therefore disagree
with the bundle **positionally** (2/7 and 0/7) exactly where the quadratic↔cubic
swap lives, while the relative order of the commands they share still agrees
(τ → 1 — a swap, not a reordering). Only the Canvas/PostScript family matches
**both** metrics (7/7, τ = 1.0). The τ values plus the positional mismatch turn
a qualitative claim ("numbered from PostScript") into a measurable fingerprint.

> **A correction, recorded honestly.** An early pass of this analysis reported
> τ = −0.90 for SWF and −0.52 for AS3. Those were artifacts of a partial-ranking
> computation that indexed past the candidate's length and counted phantom
> inversions against `undefined` labels. The corrected Kendall τ is computed over
> the intersection (the labels both orderings actually share); the real SWF/AS3
> signature is the positional mismatch, not a negative τ. The tool ships the
> corrected metric.

## Evidence conventions

- Threshold for "identical": `max|Δ| < 1e-12` over 1001 samples.
- The null is "same code by chance": an exact order match of 7 labels to 7
  codes has probability `1/7! ≈ 1.98e-4`.
- Claims point to the bundle's own bytes (byte offsets from the analysis), and
  cross-vocabulary pairs go through an explicit bridge map — never by guessing
  the other library's name.
