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
   table: `Ss={M:1,…}`, the minified name being a parameter and the result
   validated as `{ letter: integer }`. Prototype surface:
   `\.prototype\.NAME=function` — complete for an ES5-target bundle, and blind
   to `class` bodies, so check the target before trusting a total.)
2. **Measure identity.** Sample both functions on the same grid (default 1001
   points in `[0,1]`). `max|Δ| < 1e-12` means the two functions are the *same
   code* — copy or common ancestor. That threshold is **not** machine epsilon
   (double ε = 2.22e-16); it is four orders looser on purpose, so that a
   re-association of the same arithmetic still reads as identical. What earns
   the verdict is that real agreement lands at ~1e-16, not at the threshold.
   Divergence is then a **named** event, not noise: a frozen parameter, a
   discarded special case, a copy error. Named divergence is a fingerprint.
   **Try to recover a divergence before naming it editorial** — supply the
   other library's exposed parameter and re-measure. A divergence that closes
   to 1e-16 was never a code difference (worked analysis 1).
3. **Order the ancestry.** The *position* of a command in a code table is the
   lineage signature: cubic at code 3 instead of quadratic is the whole
   fingerprint, and it is a **positional** mismatch. Kendall's τ over the
   commands the two tables *share* is the control beside it — it separates a
   swap (τ stays +1) from a genuine reordering (τ falls). τ is computed over
   the intersection and nothing else: rank a label that only one side carries
   and you manufacture inversions, which is precisely the error corrected below.
   Report τ as undefined below two shared commands, and treat τ from exactly
   two as the single bit it is.
4. **Census the surface.** The diff between what a library ships (prototype
   methods) and what its consumer mentions (app + docs corpus) is the measured
   inventory of the invisible. "Mentioned nowhere" is a *haystack to search
   deliberately*, not a defect list. It is also **corpus-relative**: publish the
   manifest (roots, exclusions, file count, bytes) with the number, or the
   number means nothing. Because "mentioned" is a substring match, the two
   counts are bounds — unseen is a lower bound on the unused, used an upper
   bound on the touched — never a point estimate.

## Worked analysis 1 — easing identity (ECharts 6.0.0 × GSAP 3.12.2)

Extracted the ECharts easing table verbatim (`{linear:function…}` @ the bundle
byte offset of the analysis) and compared it against GSAP via the bridge map
(`power1.* ↔ quadratic*`, `power2.* ↔ cubic*`, …, the vocabularies differ, the
equations are the same lineage). Result:

```
default-parameter bridge   27 / 28 pairs identical   (3 elastic unpaired)
  backInOut vs back.inOut          max|Δ| = 6.62e-2
calibrated bridge          31 / 31 pairs identical   worst max|Δ| = 3.89e-16
  back.inOut(2.5949095)            max|Δ| = 2.22e-16
  elastic.{in,out,inOut}(1,0.4)    max|Δ| ≤ 3.89e-16
for contrast, the running defaults:
  elasticOut vs GSAP default (1,0.3)  max|Δ| = 2.51e-1
```

Four readings, all fingerprints:

1. **The whole table is the same code running twice.** Not "similar": the worst
   disagreement across all 31 functions, once each library's own parameter is
   supplied, is 3.89e-16 — under two double-ε. This is descent evidence: one
   copied the other, or both copied the same ancestor (the ancestor here is
   tween.js; a Chinese source comment in the ZRender easing file names it). The
   extracted table is not even self-contained: `bounceIn` calls `yn.bounceOut`
   and `bounceInOut` calls `yn.bounceIn` — the table closes over the variable it
   is being assigned to, and the extractor detects that name and rebinds those
   functions against the extracted object.
2. **`backInOut` is a frozen default, not a gene loss.** Penner's InOut variant
   multiplies the overshoot by 1.525 (`1.70158 × 1.525 = 2.5949095`). ZRender
   hard-codes the product; GSAP keeps `1.70158` and does not apply the ×1.525 in
   its default. The corrective is one argument: `back.inOut(2.5949095)` →
   2.22e-16. And `backIn`/`backOut` already agree at the default — the
   divergence is exactly and only Penner's In-Out exception. **This sharpens the
   earlier reading**: the first pass called it a discarded gene. GSAP did not
   discard it, it parameterised it and defaulted the other way. That is *more*
   descent evidence, not less: the equation is untouched.
3. **The elastic freeze and the dead branch are one fact.** ZRender's elastic
   opens `var e, n = .1` and then branches `!n || n < 1 ? (n = 1, e = .1) : e =
   .4*Math.asin(1/n)/(2*Math.PI)`. `n` is a literal `0.1`, so the `asin` arm can
   never execute and the amplitude/period are pinned at `(1, 0.4)` by
   unreachable code. That is why `elastic.*(1,0.4)` matches at ≤ 3.89e-16 —
   the frozen parameter *is* the silenced branch, seen from the numeric side.
   Both are the same inherited event, and either one alone under-reads it.
4. **The default gap is still real in a running app.** GSAP's default elastic is
   `(1, 0.3)`: two same-named elastic animations in one page are 2.51e-1 apart
   and no log warns. Identity at the calibrated bridge and divergence at the
   defaults are not in tension — the first is about ancestry, the second about
   what actually runs.

> **A note on bridges.** A pairing that only compares defaults will *miss*
> identities and *invent* divergences. The three elastic functions were left out
> of the first bridge as "params differ" and therefore never entered the
> denominator at all — "27 of 31" reads as four divergences when three were
> simply not measured. The tool now reports unpaired names explicitly, because
> an easing nobody compared is a hole in the census, not a non-result.

## Worked analysis 2 — CMD lineage (ECharts 6.0.0)

Extracted `Ss={M:1,L:2,C:3,Q:4,A:5,Z:6,R:7}` verbatim and fingerprinted it:

```
CMD table: M:1,L:2,C:3,Q:4,A:5,Z:6,R:7
Canvas/PostScript        posMatch 7/7   shared 5/5  τ = 1.0000
AS3 GraphicsPathCommand  posMatch 2/7   shared 4/5  τ = 0.6667
SWF edge records         posMatch 0/7   shared 2/5  τ = 1.0000  ← one pair, one bit
PostScript-only          posMatch 3/7   shared 4/5  τ = 1.0000
P(exact 7-label order by chance) = 1/7! = 1.98e-4
```

The reading: code 3 is **cubic** (`C:3`). In SWF the native curve is quadratic
(`CURVE_TO = 3`); AS3 likewise puts its quadratic at 3. Both therefore disagree
with the bundle **positionally** (2/7 and 0/7) exactly where the quadratic↔cubic
swap lives, while the relative order of the commands they share still agrees
(τ → 1 — a swap, not a reordering). Only the Canvas/PostScript family matches
**both** metrics (7/7, τ = 1.0). The positional mismatch, with τ as its control,
turns a qualitative claim ("numbered from PostScript") into a measurable
fingerprint.

The `1/7!` null applies to the 7/7 row and to that row only: it is the
probability of a random permutation of seven labels landing on all seven codes.
It is not a p-value for the candidates that fail positionally — those are
rejected deterministically, at code 3, with no null needed.

> **A correction, recorded honestly — in two passes.**
>
> *First pass.* An early version of this analysis reported τ = −0.90 for SWF and
> −0.52 for AS3. Those were artifacts of a partial-ranking computation that
> indexed past the *candidate's* length and counted phantom inversions against
> `undefined` labels.
>
> *Second pass (2026-08-23).* The fix was itself incomplete. It restricted the
> ranking to the five core commands but still ranked labels the *bundle* does
> not carry, where `indexOf` returns −1 — the same phantom-inversion bug from
> the other side. A bundle table of `M,L,C,Q` scored τ = 0.2 against
> Canvas/PostScript where the truthful answer over the shared labels is 1.0. τ
> is now computed over the intersection in both directions, is `null` below two
> shared commands, and is flagged as a single bit at exactly two. Both failure
> modes are pinned by regression tests in `test/lineage.test.mjs`.
>
> Related, found in the same pass: `posMatch` compared the candidate against the
> bundle's *sort order* rather than its code values, so a table numbered `M:2,
> L:3, …` — a real difference in the fingerprint — scored a perfect 7/7. It now
> reads the codes.
>
> The published numbers for ECharts 6.0.0 are unaffected by either defect: its
> table carries all five core commands and is numbered 1..7 contiguously. The
> defects were in the instrument's behaviour on *other* tables, which is exactly
> what a public tool has to get right.

## Evidence conventions

- Threshold for "identical": `max|Δ| < 1e-12` over 1001 samples — a tolerance,
  not machine epsilon (double ε = 2.22e-16). Report the worst |Δ| among the
  pairs called identical, so the reader sees the margin and not just the verdict.
- Report what was **not** compared. An unpaired function is a hole in the
  census; omitting it from the denominator flatters the result.
- Census figures are published with their corpus manifest, and as bounds.
- The null is "same code by chance": an exact order match of 7 labels to 7
  codes has probability `1/7! ≈ 1.98e-4`.
- Claims point to the bundle's own bytes (byte offsets from the analysis), and
  cross-vocabulary pairs go through an explicit bridge map — never by guessing
  the other library's name.
