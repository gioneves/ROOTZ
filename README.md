# Bundle-DNA

**Phylogenetic forensics for minified JavaScript libraries.**

Bundle-DNA turns a minified bundle into a genealogical specimen. It answers
three questions that no existing tool answers numerically:

1. **`identity`** — are two libraries running the *same code*? (numeric identity
   test over their easing tables: bit-identical means one copied the other, or
   both copied the same ancestor).
2. **`lineage`** — which ancestor does a path-command table descend from?
   (order fingerprint with Kendall's τ against the candidate families).
3. **`census`** — how much of a library's shipped surface is actually used by
   the code that consumes it? (the "mentioned nowhere" inventory).

Built on the **phylogenetic bundle-analysis method** developed during the ROOTZ
archaeological analysis of an ECharts/ZRender/GSAP application, with AI
assistance. The flagship results of that analysis are the test fixtures and the
worked examples in this README.

## Why it exists

A minified bundle is a fossil record. It preserves every identifier that is
part of a public contract (`X.prototype.name = function` survives minification),
it preserves literals that were copied verbatim from other libraries, and it
preserves **dead branches** — code that is structurally complete but
functionally silenced. None of that is visible to a linter. Bundle-DNA makes it
measurable:

- **Easing identity**: two libraries whose easing tables agree to 3.9e-16 —
  under two double-ε — on all 31 functions are not "similar"; they are the same
  code running twice. Identity is descent evidence.
- **Command-order fingerprints**: a `PathProxy.CMD` table whose ordering matches
  the Canvas/PostScript family positionally (7/7) and ordinally (τ = 1.00 over
  all five core commands) — while the AS3 and SWF families both disagree
  POSITIONALLY (2/7 and 0/7) because their native curve is quadratic — does not
  just "resemble" the PostScript family; it descends from it.
- **Shipped-surface censuses**: 1182 prototype methods declared, 512 mentioned
  nowhere by the consuming application *against a stated corpus* — a measured
  inventory of what the engine ships and the project never touches.

## Install

```bash
npm install -g bundle-dna
# or run without install:
node bin/bundle-dna.mjs --help
```

> ⚠️ **`identity` executes the bundles it analyses.** Extraction `eval`s the
> slice of the analysed bundle that holds the table, and `--gsap` is `require`d
> in full. That is unavoidable for a numeric identity test — you cannot sample a
> function you have not instantiated — but it means the tool must only be
> pointed at artifacts you are willing to run. Analyse untrusted bundles in a
> sandbox. `lineage` and `census` do not execute the comparison bundle
> (`lineage` still `eval`s the extracted object literal, validated as
> `{ letter: integer }`).

## Usage

### `identity` — numeric identity test between two easing tables

Compare the ZRender easing table against GSAP's (via the canonical bridge map),
or any two same-name tables:

```bash
# cross-vocabulary: ZRender (ECharts bundle) vs GSAP (uses the bridge table)
bundle-dna identity --zrender /path/to/echarts.js --gsap /path/to/gsap.js

# …with each library's frozen parameter supplied instead of its default
bundle-dna identity --zrender /path/to/echarts.js --gsap /path/to/gsap.js --calibrated

# same-name comparison of two extracted tables
bundle-dna identity --table-a a.js --table-b b.js --samples 1001
```

Output — the identical/divergent split, `max|Δ|` and `mean|Δ|` for every
divergence, the worst `|Δ|` among the pairs called identical, and the easings
the bridge did **not** pair (an unpaired easing is a hole in the census, not a
non-result).

The threshold is `1e-12`. That is **not** machine epsilon — double ε is
2.22e-16; `1e-12` is a deliberately loose tolerance so that a legitimate
re-association of the same arithmetic still reads as identical. What earns the
verdict is that the measured agreement sits four orders *below* it.

The worked example, ECharts 6.0.0 × GSAP 3.12.2, at both bridges:

```
$ bundle-dna identity --zrender c/e.js --gsap c/g.js
identity [default-parameter bridge]: 27 identical / 1 divergent
  28 pairs · 1001 samples · threshold 1e-12
  worst |Δ| among the identical: 3.33e-16  (double ε = 2.22e-16)
  divergent  backInOut        max|Δ| = 6.62e-2 @t=0.667  mean|Δ| = 3.72e-2
  UNPAIRED (not compared — not a "no divergence"): elasticIn, elasticOut, elasticInOut

$ bundle-dna identity --zrender c/e.js --gsap c/g.js --calibrated
identity [calibrated bridge]: 31 identical / 0 divergent
  31 pairs · 1001 samples · threshold 1e-12
  worst |Δ| among the identical: 3.89e-16  (double ε = 2.22e-16)
```

> **Reading the result.** The default bridge says 27 of 28. The calibrated
> bridge says **31 of 31, worst |Δ| = 3.89e-16 — under two double-ε across the
> whole table.** Both are true, and the gap between them is the finding: *the
> apparent divergences are not code differences, they are frozen defaults*, and
> each is numerically recoverable.
>
> - `backInOut` — ZRender hard-codes `2.5949095 = 1.70158 × 1.525`, Penner's
>   In-Out exception. GSAP kept the parameter and dropped the `×1.525` from its
>   default. `back.inOut(2.5949095)` closes the gap to 2.22e-16. Note that
>   `backIn`/`backOut` already agree at the default `1.70158`: the divergence is
>   exactly and only the In-Out exception, which is what makes it a *gene*
>   rather than a rewrite.
> - `elastic*` — ZRender's `var n=.1` can never satisfy the `n<1 ? … :
>   asin(1/n)` guard, so amplitude and period are frozen at `(1, 0.4)` by a
>   branch that cannot execute. `elastic.*(1,0.4)` → ≤ 3.89e-16. The dead branch
>   and the `(1, 0.4)` identity are **one fact**, not two.
>
> A parameter divergence is weaker evidence of editorial distance and *stronger*
> evidence of descent than a code divergence: the equation survived intact and
> only a default moved. The practical consequence is unchanged — GSAP's default
> `elastic.out` is `(1, 0.3)`, so the same-named easing in the two libraries is
> 2.51e-1 apart in a running app, and no log warns about it.

### `lineage` — path-command lineage fingerprint

Extract a `CMD` table (e.g. `Ss={M:1,L:2,C:3,Q:4,A:5,Z:6,R:7}`) from a bundle
and fingerprint it against the candidate families:

```bash
bundle-dna lineage --bundle /path/to/echarts.js
# or with an explicit table:
bundle-dna lineage --cmd "M:1,L:2,C:3,Q:4,A:5,Z:6,R:7"
```

The minified table name is a parameter (`--marker`, default `Ss`), and a
candidate object is rejected unless it is `{ letter: integer }`.

Output — for every candidate lineage: positional match against the table's
**real code values**, how many of the 5 core commands the candidate and the
bundle *both* carry (`shared`), Kendall's τ over exactly those, and the chance
probability `1/n!` for the table's own size. The worked example:

```
CMD table: M:1,L:2,C:3,Q:4,A:5,Z:6,R:7
CMD order: M,L,C,Q,A,Z,R   (n = 7)
P(exact 7-label order by chance) = 1/7! = 1.98e-4
  Canvas/PostScript            posMatch 7/7   shared 5/5  τ = 1.0000
  AS3 GraphicsPathCommand      posMatch 2/7   shared 4/5  τ = 0.6667
  SWF edge records             posMatch 0/7   shared 2/5  τ = 1.0000  ← τ from a single pair (1 bit)
  PostScript-only              posMatch 3/7   shared 4/5  τ = 1.0000
```

> **Reading the result.** Two metrics, two questions. **Positional match** asks
> "does this code slot carry the same command as the ancestor?" — only
> Canvas/PostScript says yes at 7/7, because its code 3 is **cubic**. AS3 and
> SWF both put their native (quadratic) curve at code 3, so they disagree
> positionally (2/7 and 0/7) exactly where the swap lives. **Kendall's τ** asks
> "is the relative order of the commands we both share the same?" — it is for
> every family (τ → 1), because the positional difference is a *swap*, not a
> reordering. The lineage signature is the pair: **the parent matches both, the
> quadratic families fail positionally**.
>
> τ is the weaker of the two and the tool says so. It is reported only over the
> commands both orderings carry, it is `n/a` below two shared commands, and at
> exactly two shared commands it can only be ±1 — one bit, which is why the SWF
> row is flagged. Read `posMatch`; τ is the control that rules out "same
> commands, shuffled".

> **Two corrections, recorded.** (1) An early draft reported τ = −0.90 for SWF
> and −0.52 for AS3. Those were phantom inversions from ranking labels past the
> *candidate's* length. (2) The first fix still ranked labels absent from the
> *bundle* (`indexOf` → −1) — the same bug from the other side, which scored a
> `M,L,C,Q` table against Canvas/PostScript at τ = 0.2 instead of 1.0. τ is now
> computed over the intersection in both directions, and both cases are pinned
> by regression tests. Separately, `posMatch` used to compare against the sort
> order rather than the code values, so a table numbered from 2 scored a perfect
> 7/7; it now reads the codes.

### `census` — shipped surface vs usage

Extract every prototype method a bundle declares and diff it against a usage
corpus (the consuming app + its documentation):

```bash
bundle-dna census --bundle ./vendor/echarts.js --corpus ./app --corpus ./docs
# equivalently:
bundle-dna census --bundle ./vendor/echarts.js --corpus ./app ./docs
```

Output — total methods, private (`_`-prefixed), public, public *used by the
corpus*, public **mentioned nowhere**, and the **corpus manifest** that makes
the number reproducible. The worked example on an ECharts 6.0.0 bundle:

```
prototype methods declared: 1182
  private (_-prefixed):     361  (31%)
  public surface:           821  (69%)
  public used by corpus:    309  (37.6%)   ← upper bound
  public mentioned nowhere: 512  (62.4%)  ← lower bound

of the 309 "used", 83 match only ambiguously
(short name, or a substring of another declared method): has, get, set, each, on, off, trigger, clear, …

CORPUS MANIFEST — the number above is not reproducible without it
  roots:    ./inst/app/www  ./docs  ./skills
  excluded: node_modules, .git, dist, c
  files:    133   bytes: 3736042
```

> **Reading the result.** 62.4% is *not* a to-do list — most of it is
> chart-internal machinery a consumer correctly never touches. The value is
> converting "we probably know most of it" into a measured "we know one third
> of it", and finding the deliberate haystack for the features that are alive
> in the bundle and unused.

> ⚠️ **A census measures the corpus as much as the bundle.** The same bundle
> reads 71.6% unseen against the app alone, 62.4% against app+docs+skills, and
> **1.9%** if a vendored copy of the library's own source is anywhere inside the
> walked tree. A census figure published without its manifest is not a
> measurement, which is why the manifest is part of the output and not an
> option. Three defaults protect the number: `node_modules`/`.git`/`dist` and
> the bundle's own directory are excluded (extend with `--exclude`), and the
> bundle file itself is never read as corpus.
>
> The two bounds are real bounds. "Used" is a substring match over the
> concatenated corpus, so it can only turn unseen into used: **`unseen` is a
> lower bound on what is unused, `used` an upper bound on what is touched.**
> The `ambiguous` line sizes that slack — 83 of the 309 hits here are short
> names (`on`, `add`) or substrings of another declared method (`add` ⊂
> `addSelf`), so the honest reading is "between 226 and 309 of 821 touched".

## The method

The three instruments are one method — **bundle phylogenetics**:

1. **Extract verbatim.** A minified bundle still preserves every identifier and
   literal that is part of a public contract. Extract the gene tables without
   transcription (balanced-brace scans, regexes) so the evidence is the bundle's
   own bytes.
2. **Measure identity.** Two functions that agree to within a tolerance four
   orders above double ε, on 1001 points, are the same code. Where they diverge,
   the divergence is either a named editorial decision (a frozen parameter, a
   discarded special case) or a copy error — both are fingerprints. Before
   calling a divergence editorial, try to *recover* it by supplying the other
   library's parameter: a divergence that closes at 1e-16 was never a code
   difference.
3. **Order the ancestry.** The *position* of a command in a code table (cubic at
   3 rather than quadratic) is the lineage signature; Kendall's τ over the
   commands the two tables share is the control that separates a swap from a
   reordering. Compute τ over the intersection and over nothing else.
4. **Census the surface.** The diff between what a library ships and what its
   consumer mentions is the measured inventory of the invisible — reported with
   the corpus that produced it, and as bounds rather than a point.

See [`docs/METHOD.md`](docs/METHOD.md) for the full write-up, the evidence
conventions, and the two worked analyses (easing identity + CMD lineage) with
their exact numbers.

## Roadmap (v1.1)

The flagship instruments are v1.0. Three more instruments are specified in
[`docs/ROADMAP.md`](docs/ROADMAP.md) with open-issue descriptions:

- **`genes`** — verbatim extraction of magic-constant inventories.
- **`deadbranch`** — detection of silenced branches (a live gene that can never
  execute).
- **`amputations`** — historical diff of a library across git tags (organs
  deleted without a changelog note).

## License

MIT. The method is documented; the code is yours to fork. If you build
something on the identity or lineage results, citing the method helps the next
archaeologist find the same haystack.

## Publishing

The repo is ready to publish. With the GitHub CLI:

```bash
# create the public repo and push
gh repo create bundle-dna --public --source . --remote origin --push

# file the three v1.1 issues — one body per issue, split out of docs/ROADMAP.md
# (`--body-file docs/ROADMAP.md` three times files the whole roadmap as all three)
gh issue create --title "instrument genes: magic-constant inventories" \
  --body-file docs/issues/genes.md
gh issue create --title "instrument deadbranch: silenced branches" \
  --body-file docs/issues/deadbranch.md
gh issue create --title "instrument amputations: historical diffs across git tags" \
  --body-file docs/issues/amputations.md
```

`package.json` carries `repository`/`homepage`/`bugs` pointing at
`github.com/gioneves/bundle-dna` — **check that against the account the repo is
actually created under before `npm publish`**, and confirm the name `bundle-dna`
is free on the registry (`npm view bundle-dna`).

---

*"The mushroom grows because the grave was fertile."* — the ROOTZ analysis
(this method's origin) calls the reconstructed authoring layer of
ECharts/ZRender "the mushroom on Flash's grave". This tool is the method that
found the mycelium.
